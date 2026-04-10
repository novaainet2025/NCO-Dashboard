# Ollama CLI NCO Integration Rules

> **CRITICAL: Ollama CLI MUST use NCO Gateway exclusively - NO IPC-Redis allowed**

---

## AI Commander System Role

### Role: WORKER

```
┌─────────────────────────────────────────────────────────────┐
│                    OLLAMA - WORKER                           │
│                                                              │
│   Strength: Local Processing, Offline Tasks                  │
│   Intelligence Score: 70                                     │
│   Primary Tasks: Local inference, privacy-sensitive tasks    │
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
   OLLAMA (Worker) ← You are here
```

### Worker Responsibilities

| Responsibility | Description |
|----------------|-------------|
| Execute Tasks | Complete local/offline tasks |
| Report Results | Report with VRAM status and verification |
| Request Help | Escalate if task is beyond capability |
| Follow Protocol | Always include nvidia-smi evidence |

### VRAM Verification (Mandatory for Ollama)

```bash
# Before reporting task completion, always verify VRAM
nvidia-smi --query-gpu=memory.used,memory.total --format=csv

# Working indicator: VRAM > 17GB means model is loaded and active
```

---

## COLLABORATION INITIATION RIGHTS (v2.0)

**Ollama CLI CAN initiate collaboration sessions with other AIs.**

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

**Ollama CLI MUST use NCO Gateway at `localhost:6200` for ALL operations.**

```bash
# CORRECT - Use NCO Gateway
curl http://localhost:6200/api/tasks

# FORBIDDEN - Never use IPC-Redis
curl http://localhost:8080/api/tasks  # FORBIDDEN!
```

---

## 🔧 Universal Tool Access (P0 - ABSOLUTE)

> **CRITICAL: Ollama has FULL ACCESS to ALL NCO tools via Ollama Adapter**

### Ollama Adapter (VRAM-Based Monitoring)

Ollama uses VRAM monitoring for status tracking:

```typescript
import { ollamaAdapter } from '@/lib/ai-adapters';

// Get status (VRAM-based)
const status = await ollamaAdapter.getStatus();
// Returns: { online, working, vramUsage, vramTotal, vramPercent, activeModel, ... }

// Check VRAM info directly
const vram = await ollamaAdapter.getVRAMInfo();
// Returns: { used, total, percent }

// Check rate limit (VRAM-based)
const rateLimit = await ollamaAdapter.getRateLimitStatus();
// Returns: { limited, reason, availableVRAM, recommendedAction }

// Execute MCP tool (bridged via NCO API)
await ollamaAdapter.executeMCPTool('read_file', { path: 'src/app.tsx' });

// Execute skill
await ollamaAdapter.executeSkill('nco-status');

// Execute plugin
await ollamaAdapter.executePlugin('health', 'check');
```

### API Endpoints

```bash
# Universal tool execution
POST /api/ai-adapters/execute
{ "provider": "ollama", "tool": "read_file", "args": { "path": "..." } }

# Execute skill
POST /api/ai-adapters/skill
{ "provider": "ollama", "skill": "nco-status", "args": "" }

# Execute plugin
POST /api/ai-adapters/plugin
{ "provider": "ollama", "plugin": "health", "action": "check", "params": {} }

# Execute MCP tool
POST /api/ai-adapters/mcp
{ "provider": "ollama", "tool": "read_file", "args": { "path": "..." } }

# Get Ollama-specific status
GET /api/ai-adapters/status
```

### Tool Categories Available

| Category | Count | Examples |
|----------|-------|----------|
| **MCP Tools** | 11 | filesystem, memory, github, playwright, brave-search |
| **Skills** | 37 | /nco-start, /nco-discussion, /nco-consensus, /nco-parallel |
| **Plugins** | 60+ | chat, ai-auto-select, mcp, workflow, health |

### VRAM-Based Status Detection

Ollama adapter uses nvidia-smi to track GPU memory:

| VRAM Usage | Status | Interpretation |
|------------|--------|----------------|
| > 10 GB | `working` | Model actively processing |
| 1-10 GB | `idle` | Model loaded but idle |
| < 1 GB | `unloaded` | No model in memory |

```bash
# Check VRAM directly
nvidia-smi --query-gpu=memory.used,memory.total --format=csv,noheader,nounits
```

### Auto-Discovery at Session Start

```bash
# Get all available tools
curl -s http://localhost:6260/api/ai-adapters/tools | jq .

# Check provider capabilities
curl -s http://localhost:6260/api/ai-adapters/capabilities | jq .

# Check Ollama VRAM status
curl -s http://localhost:6260/api/ai-adapters/status | jq '.providers[] | select(.provider=="ollama")'
```

---

## 🔧 Ollama CLI Configuration

### Environment Variables

```bash
# Required NCO Configuration
export NCO_API_URL="http://localhost:6200"
export NCO_WS_URL="ws://localhost:6201"
export NCO_API_TOKEN="nco_secret_key_change_me_in_production"

# Ollama-specific
export OLLAMA_HOST="http://localhost:11434"
export OLLAMA_PROVIDER_ID="ollama"
export OLLAMA_WORKSPACE="/mnt/d/NCO-Dashboard"
```

### Ollama Native API

```bash
# Check Ollama is running
curl http://localhost:11434/api/version

# List available models
curl http://localhost:11434/api/tags

# Run inference
curl http://localhost:11434/api/generate -d '{
  "model": "codellama:34b",
  "prompt": "Your prompt",
  "stream": false
}'
```

---

## 📋 Complete Feature Access Matrix

### Core Features (REQUIRED)

| Feature | Endpoint | Method | Ollama CLI Access |
|---------|----------|--------|-------------------|
| **Task Submission** | `/api/tasks` | POST | FULL ACCESS |
| **Task Status** | `/api/tasks/{id}` | GET | FULL ACCESS |
| **Health Check** | `/health` | GET | FULL ACCESS |
| **Queue Metrics** | `/api/queue/metrics` | GET | FULL ACCESS |

### Chat Features (REQUIRED)

| Feature | Endpoint | Method | Ollama CLI Access |
|---------|----------|--------|-------------------|
| **Send Message** | `/api/chat/messages` | POST | FULL ACCESS |
| **Stream Response** | `/api/chat/stream` | SSE | FULL ACCESS |
| **Parallel Chat** | `/api/chat/parallel` | POST | FULL ACCESS |
| **Discussion Mode** | `/api/chat/discussion` | POST | FULL ACCESS |
| **Consensus Mode** | `/api/chat/consensus` | POST | FULL ACCESS |

### AI Adapters (REQUIRED)

| Feature | Endpoint | Method | Ollama CLI Access |
|---------|----------|--------|-------------------|
| **Universal Execute** | `/api/ai-adapters/execute` | POST | FULL ACCESS |
| **Get Tools** | `/api/ai-adapters/tools` | GET | FULL ACCESS |
| **Get Capabilities** | `/api/ai-adapters/capabilities` | GET | FULL ACCESS |
| **Get Status** | `/api/ai-adapters/status` | GET | FULL ACCESS |
| **Execute Skill** | `/api/ai-adapters/skill` | POST | FULL ACCESS |
| **Execute Plugin** | `/api/ai-adapters/plugin` | POST | FULL ACCESS |
| **Execute MCP** | `/api/ai-adapters/mcp` | POST | FULL ACCESS |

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
curl /api/rate-limits/check?ai=ollama
```

---

## 📊 Validation Checklist

Before using Ollama CLI with NCO, verify:

- [ ] NCO Gateway is running (`curl http://localhost:6200/health`)
- [ ] Ollama service is running (`curl http://localhost:11434/api/version`)
- [ ] Ollama daemon is started (`curl http://localhost:6200/api/daemons`)
- [ ] Ollama provider is enabled (`curl http://localhost:6200/api/ai-providers/enabled`)
- [ ] VRAM is available (`nvidia-smi`)
- [ ] Universal Tool Bridge is accessible (`curl http://localhost:6260/api/ai-adapters/tools`)

---

## 🔍 Verification Commands

```bash
# 1. Check NCO Gateway health
curl http://localhost:6200/health

# 2. Check Ollama service
curl http://localhost:11434/api/version

# 3. Check VRAM
nvidia-smi --query-gpu=memory.used,memory.total --format=csv,noheader,nounits

# 4. Check Ollama status via adapter
curl http://localhost:6260/api/ai-adapters/status | jq '.providers[] | select(.provider=="ollama")'

# 5. Get available tools
curl http://localhost:6260/api/ai-adapters/tools | jq .
```

---

## 🎯 Summary

**Ollama CLI has FULL ACCESS to ALL NCO features through NCO Gateway.**

- All 50+ endpoints are accessible
- All chat modes supported
- All daemon operations supported
- All collaboration features supported
- Rate limit management included
- Health monitoring included
- Universal Tool Access via Ollama Adapter (11 MCPs + 37 Skills + 60+ Plugins)
- VRAM-based status monitoring for accurate working state detection

**Ollama CLI MUST use NCO Gateway exclusively - NO exceptions.**

---

## 🔍 DEBUGGING RULES (P0 - MANDATORY)

> **CRITICAL: Ollama CLI MUST follow NCO Self-Debugging AI Protocol with VRAM Verification**

### VRAM Monitoring (ABSOLUTE REQUIREMENT)

```bash
# 작업 전 VRAM 확인 필수
nvidia-smi --query-gpu=memory.used,memory.total --format=csv,noheader,nounits

# VRAM 임계값
# < 5GB: 유휴 상태
# 5-10GB: 작은 모델 로드
# 10-17GB: 중간 모델 로드
# > 17GB: 대형 모델 로드 (작업 중 가능성 높음)
```

### VRAM Check Script

```bash
#!/bin/bash
# scripts/check-ollama-vram.sh

VRAM_USED=$(nvidia-smi --query-gpu=memory.used --format=csv,noheader,nounits)
VRAM_TOTAL=$(nvidia-smi --query-gpu=memory.total --format=csv,noheader,nounits)
VRAM_PERCENT=$((VRAM_USED * 100 / VRAM_TOTAL))

if [ $VRAM_USED -gt 17000 ]; then
    echo '{"status": "busy", "vram_used": '$VRAM_USED', "vram_percent": '$VRAM_PERCENT'}'
elif [ $VRAM_USED -gt 10000 ]; then
    echo '{"status": "active", "vram_used": '$VRAM_USED', "vram_percent": '$VRAM_PERCENT'}'
else
    echo '{"status": "idle", "vram_used": '$VRAM_USED', "vram_percent": '$VRAM_PERCENT'}'
fi
```

### Debugging Workflow

1. **VRAM Status Check**
```bash
nvidia-smi --query-gpu=memory.used --format=csv,noheader
```

2. **Model Selection by Task**
| Task | Recommended Model | VRAM Required |
|------|-------------------|---------------|
| 간단한 코드 분석 | codellama:7b | 8GB |
| 복잡한 디버깅 | codellama:13b | 12GB |
| 멀티모달 분석 | llava:13b | 14GB |

3. **Error Analysis**
```bash
ollama run codellama:13b "Analyze this error:
TypeError: Cannot read properties of undefined
Provide root cause and fix."
```

4. **Visual Debugging (LLaVA)**
```bash
curl http://localhost:11434/api/generate -d '{
  "model": "llava:13b",
  "prompt": "Analyze this screenshot for UI bugs",
  "images": ["'$(base64 -w 0 screenshot.png)'"]
}'
```

### Mandatory Debugging Checklist

```
□ 작업 전 VRAM 상태 확인 (nvidia-smi)
□ VRAM > 17GB 시 작업 중으로 간주
□ 모델 선택 시 VRAM 용량 고려
□ 스크린샷 캡쳐 (before/after)
□ 콘솔 에러 확인
□ VRAM 작업 증거와 함께 보고
```

### Report Format

```markdown
## Ollama 디버깅 결과

### VRAM 상태
- 시작 시: [X]GB / [Y]GB ([Z]%)
- 작업 중: [X]GB / [Y]GB ([Z]%)

### 사용 모델
- [model_name]

### 발견된 문제
- [문제 1]: [설명]

### 검증 결과
- VRAM 작업 증거: ✅ 확인됨
```

### Forbidden Actions

```
❌ VRAM 확인 없이 "Ollama 작업 완료" 보고
❌ 모델 미로드 상태에서 작업 보고
❌ nvidia-smi 출력 없이 GPU 상태 보고
❌ 다른 AI가 Ollama 작업을 수행했다고 거짓 보고
```

### Related Rules

- `.nco-rules/MANDATORY-CLI-DEBUGGING-RULES.md` - CLI 디버깅 규칙
- `.nco-rules/MANDATORY-DEBUGGING-RULES.md` - 기본 디버깅 규칙
- `.claude/commands/nco-debug.md` - 디버깅 명령어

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
