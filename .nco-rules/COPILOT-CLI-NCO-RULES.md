# Copilot CLI NCO Integration Rules

> **CRITICAL: Copilot CLI MUST use NCO Gateway exclusively - NO IPC-Redis allowed**

---

## AI Commander System Role

### Role: WORKER

```
┌─────────────────────────────────────────────────────────────┐
│                   COPILOT - WORKER                           │
│                                                              │
│   Strength: Auto-completion, Repetitive Tasks                │
│   Intelligence Score: 75                                     │
│   Primary Tasks: Code completion, boilerplate generation     │
└─────────────────────────────────────────────────────────────┘
```

### Permissions Matrix

```yaml
permissions:
  canInitiateCollaboration: true   # Can request collaboration
  canDelegateToOthers: false       # Cannot delegate tasks
  canSupervise: false              # Cannot supervise other AIs
  canFinalApprove: false           # Final approval requires Commander
  reportTo: viceCommander          # Reports to gemini/aider
```

### Command Chain

```
Commander (claude-code/opencode)
          ↓
Vice Commander (gemini/aider)
          ↓
   COPILOT (Worker) ← You are here
```

### Worker Responsibilities

| Responsibility | Description |
|----------------|-------------|
| Execute Tasks | Complete assigned completion/repetitive tasks |
| Report Results | Report with source and verification |
| Request Help | Escalate if task is beyond capability |
| Follow Protocol | Always include evidence in reports |

---

## COLLABORATION INITIATION RIGHTS (v2.0)

**Copilot CLI CAN initiate collaboration sessions with other AIs.**

As of NCO v2.0, **ALL AI CLIs have equal collaboration initiation rights**.

### Your Permissions

```yaml
permissions:
  canInitiateCollaboration: true   # ✅ YOU CAN START COLLABORATIONS
  canDelegateToOthers: false       # Cannot delegate tasks
  canSupervise: false              # Cannot supervise other AIs
  canFinalApprove: false           # Final approval requires Commander
```

### Available Collaboration Commands

```bash
# Parallel - Send to multiple AIs simultaneously
/nco-parallel claude-code gemini "Your prompt here"

# Discussion - Multi-turn discussion between AIs
/nco-discussion claude-code aider --rounds 3 "Topic to discuss"

# Consensus - Build agreement between AIs
/nco-consensus claude-code gemini aider --threshold 0.8 "Decision topic"
```

### When to Initiate Collaboration

| Scenario | Recommended Action |
|----------|-------------------|
| Need code review | `/nco-parallel claude-code gemini "Review this code"` |
| Architecture question | `/nco-discussion claude-code --rounds 2 "Design question"` |
| Important decision | `/nco-consensus claude-code gemini "Decision"` |
| Need different perspective | `/nco-parallel` with 2+ AIs |

### Reference Documents

- `.nco-workspace/commands/collaboration/nco-parallel.md`
- `.nco-workspace/commands/collaboration/nco-discussion.md`
- `.nco-workspace/commands/collaboration/nco-consensus.md`
- `.nco-rules/UNIFIED-AI-COLLABORATION-RULES.md`

---

## Kanban Usage Rules

Follow Kanban execution and grouping rules:
- `.nco-rules/KANBAN-BOARD-RULES.md`
- `docs/kanban-usage.md`

Checklist:
- [ ] statuses: `pending`, `in_progress`, `blocked`, `completed`
- [ ] retry only after fixes
- [ ] parallel requires explicit eligibility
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

## 🚨 ABSOLUTE REQUIREMENTS

### 1. NCO Gateway Only (MANDATORY)

**Copilot CLI MUST use NCO Gateway at `localhost:6200` for ALL operations.**

```bash
# ✅ CORRECT - Use NCO Gateway
curl http://localhost:6200/api/tasks

# ❌ FORBIDDEN - Never use IPC-Redis
curl http://localhost:8080/api/tasks  # FORBIDDEN!
```

**Rule:** All Copilot CLI operations MUST go through NCO Gateway. Any direct IPC-Redis access is FORBIDDEN.

---

## 📋 Complete Feature Access Matrix

### ✅ Core Features (REQUIRED)

| Feature | Endpoint | Method | Copilot CLI Access |
|---------|----------|--------|------------------|
| **Task Submission** | `/api/tasks` | POST | ✅ FULL ACCESS |
| **Task Status** | `/api/tasks/{id}` | GET | ✅ FULL ACCESS |
| **Task Cancellation** | `/api/tasks/{id}` | DELETE | ✅ FULL ACCESS |
| **Health Check** | `/health` | GET | ✅ FULL ACCESS |
| **Queue Metrics** | `/api/queue/metrics` | GET | ✅ FULL ACCESS |

### ✅ Chat Features (REQUIRED)

| Feature | Endpoint | Method | Copilot CLI Access |
|---------|----------|--------|------------------|
| **Send Message** | `/api/chat/messages` | POST | ✅ FULL ACCESS |
| **Stream Response** | `/api/chat/stream` | SSE | ✅ FULL ACCESS |
| **Parallel Chat** | `/api/chat/parallel` | POST | ✅ FULL ACCESS |
| **Discussion Mode** | `/api/chat/discussion` | POST | ✅ FULL ACCESS |
| **Consensus Mode** | `/api/chat/consensus` | POST | ✅ FULL ACCESS |
| **Broadcast** | `/api/chat/broadcast` | POST | ✅ FULL ACCESS |
| **List AIs** | `/api/chat/ais` | GET | ✅ FULL ACCESS |

### ✅ Daemon Management (REQUIRED)

| Feature | Endpoint | Method | Copilot CLI Access |
|---------|----------|--------|------------------|
| **List Daemons** | `/api/daemons` | GET | ✅ FULL ACCESS |
| **Start Daemon** | `/api/daemons/{name}/start` | POST | ✅ FULL ACCESS |
| **Stop Daemon** | `/api/daemons/{name}/stop` | POST | ✅ FULL ACCESS |
| **Restart Daemon** | `/api/daemons/{name}/restart` | POST | ✅ FULL ACCESS |
| **Daemon Status** | `/api/daemons/{name}/status` | GET | ✅ FULL ACCESS |

### ✅ Rate Limit Management (REQUIRED)

| Feature | Endpoint | Method | Copilot CLI Access |
|---------|----------|--------|------------------|
| **Check Rate Limit** | `/api/rate-limits/check` | GET | ✅ FULL ACCESS |
| **Rate Limit History** | `/api/rate-limits/history` | GET/POST | ✅ FULL ACCESS |
| **Rate Limit State** | `/api/rate-limits/state` | GET | ✅ FULL ACCESS |

### ✅ AI Provider Management (REQUIRED)

| Feature | Endpoint | Method | Copilot CLI Access |
|---------|----------|--------|------------------|
| **List Providers** | `/api/ai-providers` | GET | ✅ FULL ACCESS |
| **Enabled Providers** | `/api/ai-providers/enabled` | GET | ✅ FULL ACCESS |
| **Provider Config** | `/api/ai-providers/config` | GET | ✅ FULL ACCESS |

### ✅ Collaboration Features (REQUIRED)

| Feature | Endpoint | Method | Copilot CLI Access |
|---------|----------|--------|------------------|
| **Create Session** | `/api/collaboration/sessions` | POST | ✅ FULL ACCESS |
| **List Sessions** | `/api/collaboration/sessions` | GET | ✅ FULL ACCESS |
| **Session Messages** | `/api/collaboration/sessions/{id}/messages` | GET | ✅ FULL ACCESS |

### ✅ Workspace Management (REQUIRED)

| Feature | Endpoint | Method | Copilot CLI Access |
|---------|----------|--------|------------------|
| **List Workspaces** | `/api/workspaces` | GET | ✅ FULL ACCESS |
| **Create Workspace** | `/api/workspaces` | POST | ✅ FULL ACCESS |
| **Get Workspace** | `/api/workspaces/{id}` | GET | ✅ FULL ACCESS |
| **Update Workspace** | `/api/workspaces/{id}` | PUT | ✅ FULL ACCESS |

### ✅ Task Master (REQUIRED)

| Feature | Endpoint | Method | Copilot CLI Access |
|---------|----------|--------|------------------|
| **List Projects** | `/api/task-master/projects` | GET | ✅ FULL ACCESS |
| **Create Project** | `/api/task-master/projects` | POST | ✅ FULL ACCESS |
| **List Tasks** | `/api/task-master/tasks` | GET | ✅ FULL ACCESS |
| **Create Task** | `/api/task-master/tasks` | POST | ✅ FULL ACCESS |
| **Delegate Task** | `/api/task-master/tasks/{id}/delegate` | POST | ✅ FULL ACCESS |

### ✅ Health & Monitoring (REQUIRED)

| Feature | Endpoint | Method | Copilot CLI Access |
|---------|----------|--------|------------------|
| **Health Check** | `/health` | GET | ✅ FULL ACCESS |
| **Monitoring Status** | `/api/health-monitoring` | GET | ✅ FULL ACCESS |
| **Recovery Actions** | `/api/recovery` | GET/POST | ✅ FULL ACCESS |

### ✅ Cache Management (REQUIRED)

| Feature | Endpoint | Method | Copilot CLI Access |
|---------|----------|--------|------------------|
| **Get Cache** | `/api/cache` | GET | ✅ FULL ACCESS |
| **Set Cache** | `/api/cache` | POST | ✅ FULL ACCESS |
| **Delete Cache** | `/api/cache/{key}` | DELETE | ✅ FULL ACCESS |

---

## 🔧 Copilot CLI Configuration

### Environment Variables

```bash
# Required NCO Configuration
export NCO_API_URL="http://localhost:6200"
export NCO_WS_URL="ws://localhost:6201"
export NCO_API_TOKEN="nco_secret_key_change_me_in_production"

# Copilot-specific
export COPILOT_PROVIDER_ID="copilot"
export COPILOT_WORKSPACE="/mnt/d/NCO-Dashboard"
export COPILOT_REQUIRES_TTY="true"
```

### Configuration File

Copilot CLI MUST read configuration from:
- Primary: `.nco-workspace/copilot-cli-config.json`
- Fallback: Environment variables

---

## 📝 API Usage Patterns

### 1. Task Submission (MANDATORY PATTERN)

```bash
# Copilot CLI MUST use this pattern for task submission
curl -X POST http://localhost:6200/api/tasks \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer ${NCO_API_TOKEN}" \
  -d 
'{ 
    "ai": "copilot",
    "prompt": "YOUR_PROMPT",
    "task_name": "Task Description",
    "metadata": {
      "source": "copilot-cli",
      "workspace": "/mnt/d/NCO-Dashboard"
    }
  }'
```

**Rules:**
- ✅ MUST include `Authorization` header
- ✅ MUST set `ai` to `"copilot"`
- ✅ MUST include `metadata.source` as `"copilot-cli"`
- ✅ MUST sanitize prompt (remove newlines, escape special chars)

### 2. Chat Message (MANDATORY PATTERN)

```bash
# Copilot CLI MUST use this pattern for chat
curl -X POST http://localhost:6200/api/chat/messages \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer ${NCO_API_TOKEN}" \
  -d 
'{ 
    "message": "YOUR_MESSAGE",
    "ai": "copilot",
    "workspace": "default"
  }'
```

### 3. Parallel Chat (MANDATORY PATTERN)

```bash
# Copilot CLI MUST use this pattern for parallel chat
curl -X POST http://localhost:6200/api/chat/parallel \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer ${NCO_API_TOKEN}" \
  -d 
'{ 
    "message": "YOUR_MESSAGE",
    "ais": ["copilot", "gemini", "claude-code"],
    "timeout": 60000
  }'
```

**Rules:**
- ✅ MUST only use enabled providers (check `/api/ai-providers/enabled`)
- ✅ MUST set appropriate timeout (default: 60000ms)

### 4. Rate Limit Check (MANDATORY PATTERN)

```bash
# Copilot CLI MUST check rate limits BEFORE submitting tasks
curl -X GET "http://localhost:6200/api/rate-limits/check?ai=copilot" \
  -H "Authorization: Bearer ${NCO_API_TOKEN}"

# Response: {"available": true|false, "retryAfter": 0|seconds}
```

**Rules:**
- ✅ MUST check rate limit before EVERY task submission
- ✅ MUST wait for cooldown if rate limited
- ✅ MUST log rate limit events

### 5. Daemon Management (MANDATORY PATTERN)

```bash
# Copilot CLI MUST use this pattern for daemon operations
curl -X POST http://localhost:6200/api/daemons/copilot/start \
  -H "Authorization: Bearer ${NCO_API_TOKEN}"

curl -X GET http://localhost:6200/api/daemons \
  -H "Authorization: Bearer ${NCO_API_TOKEN}"
```

---

## 🚫 FORBIDDEN OPERATIONS

### ❌ NEVER Use IPC-Redis

```bash
# ❌ FORBIDDEN - Do NOT use IPC-Redis
curl http://localhost:8080/api/tasks  # FORBIDDEN!
bash /mnt/d/ipc-redis/src/send.sh copilot "prompt"  # FORBIDDEN!
```

### ❌ NEVER Bypass Rate Limits

```bash
# ❌ FORBIDDEN - Do NOT submit without rate limit check
# Always check first:
curl /api/rate-limits/check?ai=copilot
# Then submit if available
```

### ❌ NEVER Use Hardcoded Credentials

```bash
# ❌ FORBIDDEN - Do NOT hardcode tokens
curl -H "Authorization: Bearer hardcoded-token"  # FORBIDDEN!

# ✅ CORRECT - Use environment variable
curl -H "Authorization: Bearer ${NCO_API_TOKEN}"
```

---

## ✅ MANDATORY ERROR HANDLING

### Rate Limit Errors

```bash
# Copilot CLI MUST handle 429 responses
if [ "$HTTP_STATUS" == "429" ]; then
  RETRY_AFTER=$(echo "$RESPONSE" | jq -r '.retryAfter')
  echo "Rate limited. Retry after ${RETRY_AFTER}s"
  sleep "$RETRY_AFTER"
  # Retry with exponential backoff
fi
```

### Network Errors

```bash
# Copilot CLI MUST retry on network errors
MAX_RETRIES=3
RETRY_DELAY=1000
for i in $(seq 1 $MAX_RETRIES); do
  RESPONSE=$(curl ...)
  if [ $? -eq 0 ]; then
    break
  fi
  sleep $RETRY_DELAY
  RETRY_DELAY=$((RETRY_DELAY * 2))
done
```

### Timeout Handling

```bash
# Copilot CLI MUST use proper timeouts
TIMEOUT=90000  # 90 seconds default
curl --max-time $((TIMEOUT / 1000)) ...
```

---

## 📊 Validation Checklist

Before using Copilot CLI with NCO, verify:

- [ ] NCO Gateway is running (`curl http://localhost:6200/health`)
- [ ] Copilot daemon is started (`curl http://localhost:6200/api/daemons`)
- [ ] Copilot provider is enabled (`curl http://localhost:6200/api/ai-providers/enabled`)
- [ ] Rate limit check works (`curl http://localhost:6200/api/rate-limits/check?ai=copilot`)
- [ ] Configuration file exists (`.nco-workspace/copilot-cli-config.json`)
- [ ] Environment variables are set (`NCO_API_URL`, `NCO_API_TOKEN`)

---

## 🔍 Verification Commands

```bash
# 1. Check NCO Gateway health
curl http://localhost:6200/health

# 2. Check Copilot daemon status
curl http://localhost:6200/api/daemons | jq '.[] | select(.name=="copilot")'

# 3. Check Copilot provider enabled
curl http://localhost:6200/api/ai-providers/enabled | jq '.[] | select(.id=="copilot")'

# 4. Check rate limit status
curl "http://localhost:6200/api/rate-limits/check?ai=copilot"

# 5. Test task submission
curl -X POST http://localhost:6200/api/tasks \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer ${NCO_API_TOKEN}" \
  -d '{"ai":"copilot","prompt":"test","task_name":"Test Task"}'
```

---

## 📚 Reference

- **NCO Gateway**: `http://localhost:6200`
- **NCO WebSocket**: `ws://localhost:6201`
- **Configuration**: `.nco-workspace/copilot-cli-config.json`
- **Rules**: `.nco-rules/COPILOT-CLI-NCO-RULES.md`
- **CLAUDE.md**: See main project documentation

---

## 🔧 Universal Tool Access (P0 - ABSOLUTE)

> **CRITICAL: Copilot has FULL ACCESS to ALL NCO tools via Copilot Adapter**

### Copilot Adapter (Autonomous Execution Wrapper)

Copilot converts suggestions to autonomous actions:

```typescript
import { copilotAdapter } from '@/lib/ai-adapters';

// Autonomous execution (suggest → action → execute)
const result = await copilotAdapter.autonomous('create a button component');

// Get suggestion
const suggestion = await copilotAdapter.suggest('refactor this function');

// Get explanation
const explanation = await copilotAdapter.explain('how does useEffect work?');

// Convert suggestion to action
const action = await copilotAdapter.convertToAction(suggestion);

// Execute action
await copilotAdapter.executeAction(action);
```

### API Endpoints

```bash
# Universal tool execution
POST /api/ai-adapters/execute
{ "provider": "copilot", "tool": "read_file", "args": { "path": "..." } }

# Execute skill
POST /api/ai-adapters/skill
{ "provider": "copilot", "skill": "nco-status", "args": "" }

# Execute plugin
POST /api/ai-adapters/plugin
{ "provider": "copilot", "plugin": "health", "action": "check", "params": {} }

# Execute MCP tool
POST /api/ai-adapters/mcp
{ "provider": "copilot", "tool": "read_file", "args": { "path": "..." } }
```

### Tool Categories Available

| Category | Count | Examples |
|----------|-------|----------|
| **MCP Tools** | 11 | filesystem, memory, github, playwright, brave-search |
| **Skills** | 37 | /nco-start, /nco-discussion, /nco-consensus, /nco-parallel |
| **Plugins** | 60+ | chat, ai-auto-select, mcp, workflow, health |

### Auto-Discovery at Session Start

```bash
# Get all available tools
curl -s http://localhost:6260/api/ai-adapters/tools | jq .

# Check provider capabilities
curl -s http://localhost:6260/api/ai-adapters/capabilities | jq .
```

### Suggestion Type Detection

Copilot adapter automatically detects suggestion types:

| Type | Pattern | Action |
|------|---------|--------|
| `code` | Code blocks, syntax | Write to file |
| `command` | Shell commands, npm | Execute command |
| `action` | Create, update, delete | NCO task |
| `explanation` | Text explanation | Display only |

---

## 🎯 Summary

**Copilot CLI has FULL ACCESS to ALL NCO features through NCO Gateway.**

✅ **All 50+ endpoints are accessible**
✅ **All chat modes supported**
✅ **All daemon operations supported**
✅ **All collaboration features supported**
✅ **Rate limit management included**
✅ **Health monitoring included**
✅ **Universal Tool Access via Copilot Adapter (11 MCPs + 37 Skills + 60+ Plugins)**

**Copilot CLI MUST use NCO Gateway exclusively - NO exceptions.**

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
