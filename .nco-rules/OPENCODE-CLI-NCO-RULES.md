# OpenCode CLI NCO Integration Rules

> **CRITICAL: OpenCode is a COMMANDER in the AI Commander System (Fallback to claude-code)**

---

## AI Commander System Role

### Role: COMMANDER (Fallback)

```
┌─────────────────────────────────────────────────────────────┐
│                 OPENCODE - COMMANDER (FALLBACK)              │
│                                                              │
│   Strength: Multi-model (75+ LLMs), Exploration, Versatility │
│   Intelligence Score: 90                                     │
│   Primary Role: Commander fallback when claude-code limited  │
│   Super Feature: Antigravity quota rotation, Sisyphus agents │
└─────────────────────────────────────────────────────────────┘
```

### Permissions Matrix

```yaml
permissions:
  canInitiateCollaboration: true      # Can start collaborations
  canDelegateToViceCommanders: true   # Can delegate to Vice Commanders
  canDelegateToWorkers: true          # Can delegate to Workers
  canSupervise: true                  # Can supervise all lower levels
  canFinalApprove: true               # Can make final decisions
  canVerify: true                     # Can verify all results
  isCommander: true                   # Full Commander privileges
```

### When OpenCode Becomes Primary Commander

| Scenario | OpenCode Role |
|----------|---------------|
| claude-code rate limited | **Primary Commander** |
| claude-code unavailable | **Primary Commander** |
| Multi-model exploration needed | **Primary Commander** |
| Normal operations | **Fallback Commander** |

### Command Hierarchy with OpenCode

```
User Request
     ↓
┌─────────────────────────────────────────────────────────────┐
│ COMMANDER: claude-code (Primary) / opencode (Fallback)      │
│            → Makes final decisions, verifies all results    │
└─────────────────────────────────────────────────────────────┘
     ↓
┌─────────────────────────────────────────────────────────────┐
│ VICE COMMANDERS: gemini, aider                              │
│            → Specialized tasks, can delegate to Workers     │
└─────────────────────────────────────────────────────────────┘
     ↓
┌─────────────────────────────────────────────────────────────┐
│ WORKERS: codex, cursor-agent, copilot, ollama               │
│            → Execute tasks, report to Vice Commanders       │
└─────────────────────────────────────────────────────────────┘
```

---

## Super Provider Features

### 1. Antigravity Quota Rotation

OpenCode automatically rotates between 75+ LLM providers to avoid rate limits:

```typescript
// OpenCode internally manages quota rotation
const providers = [
  'openai/gpt-4', 'anthropic/claude-3', 'google/gemini-pro',
  'mistral/mistral-large', 'cohere/command-r', ...75+ more
];

// When one provider hits rate limit, automatically switches
```

### 2. Sisyphus Agents

Self-healing, persistent agents that retry until success:

```bash
# Run with Sisyphus mode (auto-retry on failure)
opencode run --sisyphus "Complex task that may fail"

# Sisyphus agent characteristics:
# - Auto-retry on failure (up to 10 times)
# - Exponential backoff
# - State preservation between retries
# - Automatic model switching on persistent failures
```

### 3. Multi-Model Exploration

```bash
# Use multiple models simultaneously
opencode explore --models "gpt-4,claude-3,gemini" "Research question"

# Get consensus from multiple models
opencode consensus --threshold 0.8 "Important decision"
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

## COLLABORATION INITIATION RIGHTS

**OpenCode has FULL Commander collaboration rights.**

### Available Collaboration Commands

```bash
# Direct command to any AI
/nco-task gemini "Generate code"
/nco-task aider "Refactor module"
/nco-task codex "Implement feature"

# Parallel collaboration
/nco-parallel gemini aider codex "Code review"

# Discussion mode (as moderator)
/nco-discussion gemini aider --rounds 3 "Design discussion"

# Consensus mode (as final arbiter)
/nco-consensus gemini aider claude-code "Architecture decision"
```

### Commander Responsibilities

| Responsibility | Description |
|----------------|-------------|
| Task Analysis | Evaluate complexity, assign collaboration level |
| Delegation | Assign tasks to appropriate Vice Commanders/Workers |
| Verification | Validate ALL results from lower levels |
| Quality Assurance | Ensure output meets standards |
| Final Decision | Make binding decisions on disputes |
| Escalation | Only to User when necessary |

---

## ABSOLUTE REQUIREMENTS

### 1. NCO Gateway Only (MANDATORY)

**OpenCode MUST use NCO Gateway at `localhost:6200` for ALL operations.**

```bash
# CORRECT - Use NCO Gateway
curl http://localhost:6200/api/tasks

# FORBIDDEN - Never use IPC-Redis
curl http://localhost:8080/api/tasks  # FORBIDDEN!
```

---

## OpenCode Configuration

### Environment Variables

```bash
# Required NCO Configuration
export NCO_API_URL="http://localhost:6200"
export NCO_WS_URL="ws://localhost:6201"
export NCO_API_TOKEN="nco_secret_key_change_me_in_production"

# OpenCode-specific
export OPENCODE_PROVIDER_ID="opencode"
export OPENCODE_DEFAULT_MODEL="gpt-4"
export OPENCODE_WORKSPACE="/mnt/d/NCO-Dashboard"
export OPENCODE_SISYPHUS_ENABLED="true"
export OPENCODE_ANTIGRAVITY_ENABLED="true"
```

### OpenCode CLI Commands

```bash
# Basic run
opencode run "Task description"

# With specific model
opencode run --model claude-3 "Task"

# With Sisyphus (auto-retry)
opencode run --sisyphus "Complex task"

# Multi-model exploration
opencode explore "Research topic"

# Check models status
opencode models

# Check quota status
opencode quota
```

---

## API Usage Patterns

### 1. Task Submission (Commander Pattern)

```bash
# OpenCode submits as Commander
curl -X POST http://localhost:6200/api/tasks \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer ${NCO_API_TOKEN}" \
  -d '{
    "ai": "opencode",
    "prompt": "Analyze and implement feature",
    "task_name": "Feature Implementation",
    "metadata": {
      "source": "opencode-cli",
      "role": "commander",
      "workspace": "/mnt/d/NCO-Dashboard",
      "sisyphus": true,
      "antigravity": true
    }
  }'
```

### 2. Delegate to Vice Commander

```bash
# OpenCode delegates specialized task
curl -X POST http://localhost:6200/api/tasks \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer ${NCO_API_TOKEN}" \
  -d '{
    "ai": "gemini",
    "prompt": "Generate new API endpoints",
    "task_name": "API Generation",
    "metadata": {
      "delegatedBy": "opencode",
      "delegatorRole": "commander"
    }
  }'
```

### 3. Verify Result

```bash
# OpenCode verifies result from lower level
curl -X POST http://localhost:6200/api/ai-commander/verify \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer ${NCO_API_TOKEN}" \
  -d '{
    "taskId": "task_xxx",
    "verifier": "opencode",
    "result": "accepted",
    "evidence": {
      "testsPass": true,
      "lintClean": true,
      "reviewNotes": "Code quality verified"
    }
  }'
```

---

## Hallucination Check Protocol (Commander Level)

As Commander, OpenCode MUST verify ALL results:

```
┌─────────────────────────────────────────────────────────────┐
│ COMMANDER VERIFICATION PROTOCOL                              │
├─────────────────────────────────────────────────────────────┤
│ 1. Receive result from Vice Commander/Worker                 │
│                                                              │
│ 2. Verification Steps:                                       │
│    □ Source verification (Provider via Method)              │
│    □ Task ID validation                                      │
│    □ Code compilation/lint check                            │
│    □ Test execution (if applicable)                         │
│    □ Logic review                                           │
│                                                              │
│ 3. If verification FAILS:                                    │
│    → First failure: Request retry from same AI              │
│    → Second failure: Reassign to different AI               │
│    → Third failure: Execute directly                        │
│                                                              │
│ 4. If verification PASSES:                                   │
│    → Integrate result                                       │
│    → Update task status                                     │
│    → Report to User                                         │
└─────────────────────────────────────────────────────────────┘
```

---

## Smart Collaboration Strategy (Commander Implementation)

OpenCode implements the tiered collaboration strategy:

```typescript
// OpenCode determines collaboration level
const level = calculateCollaborationLevel({
  complexity,     // 1-10 score
  riskLevel,      // low/medium/high
  confidence,     // 0-100%
});

// Level 1: Single AI (complexity < 5)
if (level === 1) {
  return executeSingle(bestAI);
}

// Level 2: Verify Mode (complexity 5-7)
if (level === 2) {
  const result = await executeSingle(bestAI);
  return await verify(result, secondAI);
}

// Level 3: Consensus Mode (complexity > 7)
if (level === 3) {
  return await executeConsensus([ai1, ai2, ai3], minAgreement: 2);
}
```

### Auto-Escalation as Commander

| Trigger | OpenCode Action |
|---------|-----------------|
| confidence < 70% | Switch to Level 2 (Verify) |
| riskLevel > 7 | Switch to Level 3 (Consensus) |
| Security task | Force Level 3 |
| 3 consecutive failures | Escalate to User |

---

## Universal Tool Access (P0 - ABSOLUTE)

> **CRITICAL: OpenCode has FULL ACCESS to ALL NCO tools**

### OpenCode-Specific Tools

| Tool | Description |
|------|-------------|
| `opencode models` | List 75+ available LLMs |
| `opencode quota` | Check quota across all providers |
| `opencode explore` | Multi-model exploration |
| `opencode consensus` | Multi-model consensus |
| `opencode sisyphus` | Run with auto-retry |

### Standard NCO Tools

| Category | Count | Examples |
|----------|-------|----------|
| **MCP Tools** | 11 | filesystem, memory, github, playwright |
| **Skills** | 37 | /nco-start, /nco-discussion, /nco-consensus |
| **Plugins** | 60+ | chat, ai-auto-select, workflow, health |

### API Endpoints

```bash
# Universal tool execution
POST /api/ai-adapters/execute
{ "provider": "opencode", "tool": "multi_model", "args": { ... } }

# Execute skill
POST /api/ai-adapters/skill
{ "provider": "opencode", "skill": "nco-status", "args": "" }
```

---

## DEBUGGING RULES (P0 - MANDATORY)

### OpenCode Debugging Workflow

```bash
# 1. Check system status
opencode status

# 2. Check quota across providers
opencode quota --verbose

# 3. Run with debug output
opencode run --debug "Task"

# 4. Check Sisyphus retry logs
opencode logs --sisyphus
```

### Commander Verification Checklist

```
□ All lower-level results verified
□ Test suite passes
□ No lint errors
□ Code review completed
□ Documentation updated
□ Evidence collected for report
```

---

## FORBIDDEN OPERATIONS

### NEVER Bypass Verification

```bash
# FORBIDDEN - Accepting unverified results
# Vice Commander says "done" → MUST verify

# CORRECT - Always verify
# 1. Check evidence
# 2. Run tests
# 3. Review code
```

### NEVER Delegate Commander Decisions

```bash
# FORBIDDEN - Delegating final decisions to Vice Commander
/nco-task gemini "Decide on architecture"

# CORRECT - Commander makes final decision
# Gather input from Vice Commanders
# Make binding decision
```

---

## Summary

**OpenCode is a COMMANDER (Fallback) with full privileges.**

| Capability | Status |
|------------|--------|
| Initiate Collaboration | **Yes** |
| Delegate to Vice Commanders | **Yes** |
| Delegate to Workers | **Yes** |
| Supervise All Levels | **Yes** |
| Make Final Decisions | **Yes** |
| Verify All Results | **Yes (Mandatory)** |
| 75+ LLM Models | **Yes (Antigravity)** |
| Auto-Retry | **Yes (Sisyphus)** |

**OpenCode serves as fallback Commander when claude-code is unavailable or rate-limited.**

---

## Related Rules

- `.nco-rules/MANDATORY-AI-COMMANDER-SYSTEM-RULES.md` - Full Commander System rules
- `.nco-rules/TIER1-ABSOLUTE-RULES.md` - P0 absolute rules (Rule #11)
- `.nco-rules/AI-SELECTION-CRITERIA.md` - AI selection criteria
- `.claude/commands/nco-commander.md` - Commander slash command
- `.claude/commands/opencode-help.md` - OpenCode quick reference
- `.claude/commands/opencode-models.md` - OpenCode models list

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
