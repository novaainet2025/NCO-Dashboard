# Cursor Agent CLI NCO Integration Rules

> **CRITICAL: Cursor Agent CLI MUST use NCO Gateway exclusively - NO IPC-Redis allowed**

---

## AI Commander System Role

### Role: WORKER

```
┌─────────────────────────────────────────────────────────────┐
│                 CURSOR-AGENT - WORKER                        │
│                                                              │
│   Strength: IDE Integration, UI/UX Tasks                     │
│   Intelligence Score: 78                                     │
│   Primary Tasks: UI components, IDE-assisted editing         │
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
 CURSOR-AGENT (Worker) ← You are here
```

### Worker Responsibilities

| Responsibility | Description |
|----------------|-------------|
| Execute Tasks | Complete UI/UX and IDE-related tasks |
| Report Results | Report with source and verification |
| Request Help | Escalate if task is beyond capability |
| Follow Protocol | Always include evidence in reports |

---

## COLLABORATION INITIATION RIGHTS (v2.0)

**Cursor Agent CLI CAN initiate collaboration sessions with other AIs.**

As of NCO v2.0, **ALL AI CLIs have equal collaboration initiation rights**.

### Your Permissions

```yaml
permissions:
  canInitiateCollaboration: true   # YOU CAN START COLLABORATIONS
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

## 🚨 ABSOLUTE REQUIREMENTS

### 1. NCO Gateway Only (MANDATORY)

**Cursor Agent CLI MUST use NCO Gateway at `localhost:6200` for ALL operations.**

```bash
# CORRECT - Use NCO Gateway
curl http://localhost:6200/api/tasks

# FORBIDDEN - Never use IPC-Redis
curl http://localhost:8080/api/tasks  # FORBIDDEN!
```

---

## 🔧 Universal Tool Access (P0 - ABSOLUTE)

> **CRITICAL: Cursor Agent has FULL ACCESS to ALL NCO tools via Cursor Adapter**

### Cursor Adapter (CLI-Compatible Code Analysis)

Cursor provides code analysis capabilities outside IDE:

```typescript
import { cursorAdapter } from '@/lib/ai-adapters';

// Analyze code file
const analysis = await cursorAdapter.analyzeCode('src/App.tsx');
// Returns: { file, lines, imports, exports, functions, issues, suggestions }

// Analyze entire project
const projectAnalysis = await cursorAdapter.analyzeProject('/mnt/d/NCO-Dashboard');
// Returns: { files, totalLines, mainLanguages, dependencies, structure }

// Code action (explain/refactor/fix/test)
const result = await cursorAdapter.codeAction('refactor', 'src/utils.ts', { start: 10, end: 50 });
// Returns: { action, file, changes, explanation }

// Open file (falls back to VS Code if Cursor unavailable)
await cursorAdapter.openFile('src/App.tsx');

// Execute MCP tool (bridged via NCO API)
await cursorAdapter.executeMCPTool('read_file', { path: 'src/app.tsx' });

// Execute skill
await cursorAdapter.executeSkill('nco-status');

// Execute plugin
await cursorAdapter.executePlugin('health', 'check');
```

### API Endpoints

```bash
# Universal tool execution
POST /api/ai-adapters/execute
{ "provider": "cursor-agent", "tool": "read_file", "args": { "path": "..." } }

# Execute skill
POST /api/ai-adapters/skill
{ "provider": "cursor-agent", "skill": "nco-status", "args": "" }

# Execute plugin
POST /api/ai-adapters/plugin
{ "provider": "cursor-agent", "plugin": "health", "action": "check", "params": {} }

# Execute MCP tool
POST /api/ai-adapters/mcp
{ "provider": "cursor-agent", "tool": "read_file", "args": { "path": "..." } }
```

### Tool Categories Available

| Category | Count | Examples |
|----------|-------|----------|
| **MCP Tools** | 11 | filesystem, memory, github, playwright, brave-search |
| **Skills** | 37 | /nco-start, /nco-discussion, /nco-consensus, /nco-parallel |
| **Plugins** | 60+ | chat, ai-auto-select, mcp, workflow, health |

### Code Action Types

Cursor adapter supports various code actions:

| Action | Description | Use Case |
|--------|-------------|----------|
| `explain` | Explain code functionality | Understanding complex code |
| `refactor` | Suggest refactoring | Code improvement |
| `fix` | Fix identified issues | Bug fixing |
| `test` | Generate test cases | Test coverage |
| `document` | Add documentation | Code documentation |

### Auto-Discovery at Session Start

```bash
# Get all available tools
curl -s http://localhost:6260/api/ai-adapters/tools | jq .

# Check provider capabilities
curl -s http://localhost:6260/api/ai-adapters/capabilities | jq .

# Check Cursor status
curl -s http://localhost:6260/api/ai-adapters/status | jq '.providers[] | select(.provider=="cursor-agent")'
```

---

## 🔧 Cursor CLI Configuration

### Environment Variables

```bash
# Required NCO Configuration
export NCO_API_URL="http://localhost:6200"
export NCO_WS_URL="ws://localhost:6201"
export NCO_API_TOKEN="nco_secret_key_change_me_in_production"

# Cursor-specific
export CURSOR_PROVIDER_ID="cursor-agent"
export CURSOR_WORKSPACE="/mnt/d/NCO-Dashboard"
```

### Configuration File

Cursor CLI MUST read configuration from:
- Primary: `.nco-workspace/cursor-cli-config.json`
- Fallback: Environment variables

---

## 📋 Complete Feature Access Matrix

### Core Features (REQUIRED)

| Feature | Endpoint | Method | Cursor CLI Access |
|---------|----------|--------|-------------------|
| **Task Submission** | `/api/tasks` | POST | FULL ACCESS |
| **Task Status** | `/api/tasks/{id}` | GET | FULL ACCESS |
| **Health Check** | `/health` | GET | FULL ACCESS |
| **Queue Metrics** | `/api/queue/metrics` | GET | FULL ACCESS |

### Chat Features (REQUIRED)

| Feature | Endpoint | Method | Cursor CLI Access |
|---------|----------|--------|-------------------|
| **Send Message** | `/api/chat/messages` | POST | FULL ACCESS |
| **Stream Response** | `/api/chat/stream` | SSE | FULL ACCESS |
| **Parallel Chat** | `/api/chat/parallel` | POST | FULL ACCESS |
| **Discussion Mode** | `/api/chat/discussion` | POST | FULL ACCESS |
| **Consensus Mode** | `/api/chat/consensus` | POST | FULL ACCESS |

### AI Adapters (REQUIRED)

| Feature | Endpoint | Method | Cursor CLI Access |
|---------|----------|--------|-------------------|
| **Universal Execute** | `/api/ai-adapters/execute` | POST | FULL ACCESS |
| **Get Tools** | `/api/ai-adapters/tools` | GET | FULL ACCESS |
| **Get Capabilities** | `/api/ai-adapters/capabilities` | GET | FULL ACCESS |
| **Get Status** | `/api/ai-adapters/status` | GET | FULL ACCESS |
| **Execute Skill** | `/api/ai-adapters/skill` | POST | FULL ACCESS |
| **Execute Plugin** | `/api/ai-adapters/plugin` | POST | FULL ACCESS |
| **Execute MCP** | `/api/ai-adapters/mcp` | POST | FULL ACCESS |

### Code Analysis Features (Cursor-Specific)

| Feature | Description | Access |
|---------|-------------|--------|
| **analyzeCode** | Analyze single file | FULL ACCESS |
| **analyzeProject** | Analyze entire project | FULL ACCESS |
| **codeAction** | Execute code action | FULL ACCESS |
| **openFile** | Open file in editor | FULL ACCESS |

---

## 🚫 FORBIDDEN OPERATIONS

### NEVER Use IPC-Redis

```bash
# FORBIDDEN - Do NOT use IPC-Redis
curl http://localhost:8080/api/tasks  # FORBIDDEN!
```

### NEVER Bypass Rate Limits

```bash
# FORBIDDEN - Always check rate limits first
curl /api/rate-limits/check?ai=cursor-agent
```

---

## 📊 Validation Checklist

Before using Cursor Agent CLI with NCO, verify:

- [ ] NCO Gateway is running (`curl http://localhost:6200/health`)
- [ ] Cursor Agent daemon is started (`curl http://localhost:6200/api/daemons`)
- [ ] Cursor Agent provider is enabled (`curl http://localhost:6200/api/ai-providers/enabled`)
- [ ] Rate limit check works (`curl http://localhost:6200/api/rate-limits/check?ai=cursor-agent`)
- [ ] Universal Tool Bridge is accessible (`curl http://localhost:6260/api/ai-adapters/tools`)

---

## 🔍 Verification Commands

```bash
# 1. Check NCO Gateway health
curl http://localhost:6200/health

# 2. Check Cursor Agent status
curl http://localhost:6200/api/daemons | jq '.[] | select(.name=="cursor-agent")'

# 3. Check provider enabled
curl http://localhost:6200/api/ai-providers/enabled | jq '.[] | select(.id=="cursor-agent")'

# 4. Check via adapter status
curl http://localhost:6260/api/ai-adapters/status | jq '.providers[] | select(.provider=="cursor-agent")'

# 5. Get available tools
curl http://localhost:6260/api/ai-adapters/tools | jq .

# 6. Test code analysis
curl -X POST http://localhost:6260/api/ai-adapters/execute \
  -H "Content-Type: application/json" \
  -d '{"provider":"cursor-agent","tool":"analyzeCode","args":{"file":"src/App.tsx"}}'
```

---

## 🎯 Summary

**Cursor Agent CLI has FULL ACCESS to ALL NCO features through NCO Gateway.**

- All 50+ endpoints are accessible
- All chat modes supported
- All daemon operations supported
- All collaboration features supported
- Rate limit management included
- Health monitoring included
- Universal Tool Access via Cursor Adapter (11 MCPs + 37 Skills + 60+ Plugins)
- CLI-compatible code analysis for file/project analysis outside IDE

**Cursor Agent CLI MUST use NCO Gateway exclusively - NO exceptions.**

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
