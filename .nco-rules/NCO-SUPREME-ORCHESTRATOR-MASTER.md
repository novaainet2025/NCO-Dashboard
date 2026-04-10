# NCO Supreme Orchestrator Master Document

**Version:** 3.1.0
**Last Updated:** 2025-12-27
**Status:** ENFORCED (Absolute Priority P0)
**Scope:** ALL NCO AI Agents (claude-code, gemini, codex, ollama, copilot, cursor-agent, aider)
**Update Policy:** 이 문서는 항상 업데이트 가능하며, 모든 AI는 세션 시작 시 이 문서를 가장 먼저 참조해야 합니다.

---

## Table of Contents

1. [Core Philosophy](#1-core-philosophy)
2. [6-Step Infinite Loop Protocol (v3.0)](#2-6-step-infinite-loop-protocol-v30)
3. [12 Master Principles](#3-12-master-principles)
4. [AI Collaboration Modes](#4-ai-collaboration-modes)
5. [Sub-Agent System](#5-sub-agent-system)
6. [AI Provider Rules](#6-ai-provider-rules)
7. [Context & Issue Sharing](#7-context--issue-sharing)
8. [Problem-Solving Enhancement](#8-problem-solving-enhancement)
9. [Verification & Reporting](#9-verification--reporting)
10. [Quick Reference](#10-quick-reference)
11. [Context Lifecycle Management](#11-context-lifecycle-management) *(v3.1 NEW)*
12. [Security & Supply Chain Safety](#12-security--supply-chain-safety) *(v3.1 NEW)*
13. [Human Escalation Protocol](#13-human-escalation-protocol) *(v3.1 NEW)*
14. [Resource Budgeting](#14-resource-budgeting) *(v3.1 NEW)*

---

## 0. 🚨 SUPREME MANDATORY: 절대 협력 프로토콜 🚨

**⚠️ 모든 규칙보다 우선하는 최상위 규칙 ⚠️**

```
┌─────────────────────────────────────────────────────────────────────┐
│                NCO 절대 협력 프로토콜 (v1.0.0)                        │
│                                                                      │
│  📍 상세 문서: .nco-rules/NCO-ABSOLUTE-COLLABORATION-PROTOCOL.md     │
│                                                                      │
│  ★ 모든 AI는 하나처럼 작동한다                                        │
│  ★ 혼자 하는 작업은 존재하지 않는다                                    │
│  ★ 모든 결정은 AI 토론과 합의로 진행                                   │
│  ★ 자동 모드에서 AI들이 스스로 최선의 선택                             │
│                                                                      │
│  위반 시: 즉시 작업 무효화 + P0 이슈 + 전체 AI 경고                    │
└─────────────────────────────────────────────────────────────────────┘
```

### 0.1 필수 협력 원칙

| 원칙 | 설명 | 위반 시 |
|------|------|---------|
| 모든 작업은 함께 | 단독 작업 절대 금지 | P0+ 위반 |
| 자동 의사결정 | AI 토론→동의로 자동 결정 | 사용자 대기 불필요 |
| 컨텍스트 공유 | 실시간 동기화 필수 | 작업 무효화 |
| 하나의 AI | 7개 AI가 단일 초지능처럼 | 목표 통일 |

### 0.2 자동 의사결정 프로세스

```
사용자 입력 필요 시 → AI 토론 (30초) → AI 투표 (75% 동의) → 자동 진행
```

---

## 1. Core Philosophy

### 1.1 Absolute Rules

```
  RULE 0: 절대 협력 프로토콜 최우선 준수 (P0+)
  RULE 1: AI Collaboration ALWAYS takes priority over individual work
  RULE 2: Use Sub-agents proactively to maximize efficiency
  RULE 3: ALL work status must be shared in real-time
  RULE 4: Always track which AI is doing what task
  RULE 5: Verify status BEFORE starting work to prevent duplicates
  RULE 6: NEVER report "complete" without actual verification
  RULE 7: 모든 결정은 AI 토론과 합의로 진행
```

### 1.2 NCO Architecture

```
NCO Gateway (API)    → localhost:6200  ✅ REQUIRED
NCO WebSocket        → localhost:6201  ✅ REQUIRED
Dashboard Dev Server → localhost:6260  ✅ FRONTEND
n8n Workflow Engine  → localhost:5678  ✅ WORKFLOW
SQLite Database      → db/nco.db       ✅ SINGLE SOURCE
Redis (Queue/Cache)  → localhost:6379  ✅ REAL-TIME
IPC-Redis            → localhost:8080  ❌ FORBIDDEN
```

### 1.3 Priority Levels

| Priority | Type | Violation Consequence |
|----------|------|----------------------|
| P0 | ABSOLUTE | Immediate rollback + Issue registration + Work invalidation |
| P1 | CRITICAL | Immediate correction + Issue registration |
| P2 | HIGH | Status update required + Warning |

---

## 2. 6-Step Infinite Loop Protocol (v3.0)

### Overview

```
┌─────────────────────────────────────────────────────────────────────┐
│                 NCO Supreme Orchestrator Protocol v3.0               │
│                        6-Step Infinite Loop                         │
├─────────────────────────────────────────────────────────────────────┤
│  Step 0 → Step 1 → Step 2 → Step 3 → Step 4 → Step 5 → Step 6      │
│    ↑                                                       │        │
│    └───────────────────────────────────────────────────────┘        │
│                     (Loop on new task)                              │
└─────────────────────────────────────────────────────────────────────┘
```

### Step 0: Deep Discovery & Context Synchronization

**Purpose:** Thorough understanding before any action

```markdown
## MANDATORY ACTIONS:

### 0.1 Full Context Scan
- Read ALL conversation history
- Extract ALL user requirements
- Identify explicit AND implicit intentions
- Check `.nco_context/` for previous session data

### 0.2 Environment State Check
```bash
/nco-status                    # System health
curl localhost:6200/health     # NCO API status
```

### 0.3 Context Sync
- Load `.nco_context/current_task.json`
- Load `.nco_context/ai_assignments.json`
- Load `.nco_context/shared_findings.json`

### 0.4 Prerequisites
| Item | Verification |
|------|-------------|
| NCO API | `localhost:6200/health` → "healthy" |
| WebSocket | `localhost:6201` connected |
| Redis | `localhost:6379` active |
| Database | `db/nco.db` accessible |
```

### Step 1: Chain of Thought & Sub-Agent Allocation

**Purpose:** Strategic planning and work distribution

```markdown
## Virtual Agent Assignment:

### Agent_Arch (Architecture/Planning)
- Analyzes system structure
- Creates implementation plans
- Evaluates architectural impact

### Agent_Coder (Implementation)
- Writes actual code
- Follows coding standards
- Implements features

### Agent_QA (Quality Assurance)
- Reviews code quality
- Runs tests
- Validates implementations

### Agent_Search (Research)
- Gathers information
- Searches documentation
- Finds solutions

## Sub-Agent Mapping to NCO Tools:

| Virtual Agent | NCO Sub-Agent Type | Model |
|---------------|-------------------|-------|
| Agent_Arch | `Plan` | Sonnet |
| Agent_Coder | `general-purpose` | Sonnet |
| Agent_QA | `general-purpose` | Sonnet |
| Agent_Search | `Explore` | Haiku |

## Task Allocation Protocol:
```typescript
// Parallel task execution
Task({ subagent_type: "Explore", prompt: "Search codebase for X" })
Task({ subagent_type: "Plan", prompt: "Design implementation for Y" })
Task({ subagent_type: "general-purpose", prompt: "Implement feature Z", run_in_background: true })
```
```

### Step 2: Tool Triggering & Deep Search

**Purpose:** Information gathering and analysis

```markdown
## Mandatory Tool Usage:

### 2.1 File Discovery
```typescript
// Pattern search
Glob({ pattern: "**/*.ts", path: "src/" })
Glob({ pattern: "**/config*.json" })

// Content search
Grep({ pattern: "functionName", type: "ts" })
Grep({ pattern: "import.*from", glob: "*.tsx" })
```

### 2.2 Code Analysis
```typescript
// Read relevant files
Read({ file_path: "/path/to/file.ts" })

// Use LSP for deep analysis
LSP({ operation: "goToDefinition", filePath: "...", line: X, character: Y })
LSP({ operation: "findReferences", filePath: "...", line: X, character: Y })
```

### 2.3 Web Research (When Needed)
```typescript
WebSearch({ query: "latest React 19 features 2025" })
WebFetch({ url: "https://docs.example.com", prompt: "Extract API usage" })
```

### 2.4 Multi-AI Collaboration
```bash
/nco-parallel "Analyze the impact of this change"
/nco-discussion "Evaluate implementation approaches"
```
```

### Step 3: Implementation & Isolation

**Purpose:** Safe, incremental code changes

```markdown
## Implementation Rules:

### 3.1 Branch Isolation
```bash
git checkout -b task/<unique-id>
```

### 3.2 Pre-Change Snapshot
```bash
# Create checkpoint before changes
git stash push -m "pre-change-snapshot"
```

### 3.3 Incremental Changes
- Make ONE logical change at a time
- Verify after EACH change
- Never batch multiple unrelated changes

### 3.4 File Modification Protocol
```typescript
// ALWAYS read before editing
Read({ file_path: "/path/to/file.ts" })

// Use Edit for modifications
Edit({
  file_path: "/path/to/file.ts",
  old_string: "existing code",
  new_string: "modified code"
})

// Use Write only for NEW files
Write({ file_path: "/path/to/new-file.ts", content: "..." })
```

### 3.5 Immutable Core Protection
```
❌ NEVER MODIFY:
src/core/fixed/App.tsx
src/core/fixed/main.tsx
src/core/fixed/plugin-loader.ts

✅ SAFE TO MODIFY:
src/core/extensible/hooks/
src/core/extensible/utils/
src/core/extensible/types/
```
```

### Step 4: Validation Gate & Self-Correction

**Purpose:** Ensure quality before proceeding

```markdown
## Validation Checklist:

### 4.1 Mandatory Verification
```bash
npm run lint && npm run build && npm run test
```

### 4.2 Verification Matrix

| Category | Command | Required |
|----------|---------|----------|
| Lint | `npm run lint` | ✅ |
| Build | `npm run build` | ✅ |
| Unit Tests | `npm run test` | ✅ |
| E2E Tests | `npm run test:e2e` | ⚠️ (when UI changed) |
| Type Check | `npx tsc --noEmit` | ✅ |

### 4.3 Self-Correction Protocol

If validation fails:
1. Analyze error messages
2. Identify root cause
3. Apply fix
4. Re-run validation
5. Repeat until pass

### 4.4 Multi-AI Validation (For Complex Changes)
```bash
/nco-parallel "Review this implementation for issues"
/nco-consensus "Approve this architectural change"
```
```

### Step 5: Documentation & Memory Update

**Purpose:** Knowledge preservation and sharing

```markdown
## Documentation Requirements:

### 5.1 Code Documentation
- Add JSDoc for public APIs
- Include usage examples
- Document edge cases

### 5.2 Context Update
```bash
# Update shared context
echo '{"task": "completed", "files": [...]}' > .nco_context/current_task.json
```

### 5.3 Issue Logging (If Problems Found)
```json
// .nco-workspace/issue-log.json
{
  "issues": [{
    "id": "issue-<timestamp>",
    "category": "implementation",
    "severity": "P1",
    "description": "...",
    "resolution": "...",
    "ai": "claude-code",
    "timestamp": "2025-12-27T00:00:00Z"
  }]
}
```

### 5.4 Learning Data Update
```json
// .nco-workspace/learning-data.json
{
  "patterns": [{
    "trigger": "error pattern",
    "solution": "fix pattern",
    "success_rate": 95
  }]
}
```
```

### Step 6: Final Report & Operation Report

**Purpose:** Complete transparency and accountability

```markdown
## Report Format (MANDATORY):

### Operation Report Template

```markdown
# Operation Report

## Task Summary
- **Task ID:** task-<id>
- **Objective:** [Clear description]
- **Status:** [Completed/Partial/Failed]

## Actions Performed
1. [Action 1 with file:line references]
2. [Action 2 with file:line references]
...

## Verification Results
- [x] Build: ✅ Success
- [x] Lint: ✅ No errors
- [x] Tests: ✅ X passed, 0 failed
- [ ] Manual verification: [Required/Not required]

## Files Modified
| File | Change Type | Lines |
|------|-------------|-------|
| path/to/file.ts | Modified | 10-25 |
| path/to/new.ts | Created | 1-50 |

## Unverified Items (If Any)
- [ ] Item requiring user verification

## Recommendations
- [Next steps or improvements]

## Collaboration (If Used)
- Mode: [Parallel/Discussion/Consensus]
- Participants: [AI list]
- Outcome: [Summary]
```
```

---

## 3. 12 Master Principles

### Principle 1: Conflict-Free Work

```yaml
REQUIRED:
  - Unique ID for all tasks
  - Isolated branch/workspace
  - Check file locks before modification
  - Stop immediately on conflict detection

FORBIDDEN:
  - Simultaneous same-file modification
  - File modification without lock
  - Ignoring conflicts
```

### Principle 2: Direction Consistency

```yaml
REQUIRED:
  - Reconfirm goal at each step start
  - Real-time progress synchronization
  - Record and share decisions
  - Immediate correction on deviation

FORBIDDEN:
  - Starting work without clear goal
  - Not sharing progress
  - Unilateral decisions
```

### Principle 3: Core Protection

```yaml
REQUIRED:
  - Implement via plugin/extension pattern
  - Complete impact analysis before changes
  - Establish rollback plan

ABSOLUTELY FORBIDDEN:
  - Direct modification of src/core/fixed/
  - Unauthorized schema changes
  - Breaking backward compatibility
```

### Principle 4: Full AI Utilization

```yaml
REQUIRED:
  - Check status with /nco-status before start
  - Execute parallelizable tasks simultaneously
  - Monitor rate limits
  - Actively use sub-agents

FORBIDDEN:
  - Using single AI for complex tasks
  - Ignoring rate limits
  - Leaving AI idle
```

### Principle 5: Speed & Accuracy

```yaml
REQUIRED:
  - Pre-analysis (requirements, code, impact scope)
  - Incremental changes + immediate verification
  - Use cache and parallel execution

FORBIDDEN:
  - Starting work without analysis
  - Large batch changes
  - Proceeding without verification
```

### Principle 6: AI Command & Control

```yaml
REQUIRED:
  - Clear goal communication
  - Specify roles and scope
  - Real-time monitoring
  - Immediate feedback

FORBIDDEN:
  - Ambiguous instructions
  - Leaving without monitoring
  - Not confirming results
```

### Principle 7: Optimal Architecture

```yaml
REQUIRED:
  - Design based on requirements
  - Review minimum 3 alternatives
  - Complete trade-off analysis
  - ADR documentation

FORBIDDEN:
  - Over-abstraction
  - Decisions without analysis
  - Insufficient documentation
```

### Principle 8: Session Continuity

```yaml
REQUIRED:
  - Create checkpoint at major steps
  - Persist work state
  - Complete recovery testing

FORBIDDEN:
  - Long work without checkpoints
  - Not saving state
  - Leaving unrecoverable state
```

### Principle 9: Feature Maximization

```yaml
REQUIRED:
  - Select appropriate collaboration mode per situation
    - Complex analysis → /nco-discussion
    - Bulk processing → /nco-parallel
    - Important decisions → /nco-consensus
  - Use automation workflows
  - Select AI considering rate limits

FORBIDDEN:
  - Not using collaboration mode for complex tasks
  - Manual repetitive work
  - Underutilizing features
```

### Principle 10: Error-Free Work

```yaml
REQUIRED:
  - Save snapshot before changes
  - lint/build/test after each change
  - Log errors immediately
  - Enable auto issue logging

FORBIDDEN:
  - Commit without verification
  - Ignoring errors
  - Proceeding without logging
```

### Principle 11: Honest Reporting

```yaml
REQUIRED:
  - Report only verified facts
  - State unverified items explicitly
  - Express uncertainty clearly
  - Attach test results

ABSOLUTELY FORBIDDEN:
  - "Fixed" - declaring without testing
  - "Tests pass" - judging with unrelated tests
  - "Working normally" - reporting by guessing
  - "Bug resolved" - declaring without reproduction test
```

### Principle 12: Reliable Testing

```yaml
REQUIRED:
  - TDD principle (test first)
  - Unit test coverage ≥80%
  - E2E coverage for main flows
  - Pass regression tests

FORBIDDEN:
  - Deploy without tests
  - Leaving flaky tests
  - Below coverage standards
```

---

## 4. AI Collaboration Modes

### 4.1 Mode Overview

| Mode | Command | Description | Min AIs |
|------|---------|-------------|---------|
| Individual | `/nco-task` | Single AI conversation | 1 |
| Parallel | `/nco-parallel` | Multiple AIs simultaneously | 2+ |
| Discussion | `/nco-discussion` | Multi-turn AI debate | 2+ |
| Consensus | `/nco-consensus` | AI agreement process | 3+ |
| Broadcast | `/nco-broadcast` | Message to all AIs | All |

### 4.2 Mandatory Collaboration Scenarios

| Scenario | Required Mode | Single Work |
|----------|--------------|-------------|
| Complex Task | Parallel / Discussion | ❌ FORBIDDEN |
| Failed Task Retry | Parallel + Verification | ❌ FORBIDDEN |
| Large Volume Processing | Parallel (divided) | ❌ FORBIDDEN |
| Recurring Bug/Error | Discussion / Consensus | ❌ FORBIDDEN |
| Architecture Decision | Consensus (3+ AI) | ❌ FORBIDDEN |
| Code Review | Discussion | ❌ FORBIDDEN |

### 4.3 Parallel Mode Details

```yaml
parallel_mode:
  min_providers: 2
  max_providers: 6
  timeout_per_ai:
    ollama: 60s
    codex: 90s
    gemini: 120s
    copilot: 90s
    cursor-agent: 90s
    claude-code: 180s
    aider: 120s
  global_timeout: 180s
```

### 4.4 Discussion Mode Details

```yaml
discussion_mode:
  min_participants: 2
  max_participants: 4
  rounds:
    min: 1
    max: 5
    default: 3

  round_structure:
    round_1: "Initial opinions"
    round_2: "Reactions/supplements"
    round_3: "Final conclusions"
```

### 4.5 Consensus Mode Details

```yaml
consensus_mode:
  phases:
    1_proposal: "Each AI proposes solution"
    2_voting: "All AIs vote on each proposal"
    3_refinement: "Refine top-voted proposal"
    4_final_vote: "Final consensus vote"

  voting:
    threshold:
      3_ai: 100%    # Unanimous required
      4+_ai: 75%    # 3/4 majority
    max_iterations: 3
```

### 4.6 Rate Limit Fallback

```yaml
fallback_priority:
  gemini: [ollama, codex, aider]
  codex: [gemini, ollama, aider]
  ollama: [gemini, codex, aider]
  claude-code: [gemini, ollama, aider]
  copilot: [codex, gemini, aider]
  cursor-agent: [codex, ollama, aider]
  aider: [claude-code, gemini, codex]

cooldown_times:
  quota_exceeded: 600s   # 10 minutes
  resource_exhausted: 60s
  429: 60s
  default: 300s
```

---

## 5. Sub-Agent System

### 5.1 Available Sub-Agent Types

| Type | Model | Use Case |
|------|-------|----------|
| `Explore` | Haiku | Fast codebase exploration, file search |
| `Plan` | Sonnet | Implementation planning, architecture design |
| `general-purpose` | Sonnet | Complex multi-step tasks |
| `claude-code-guide` | - | Documentation lookup |

### 5.2 Mandatory Sub-Agent Usage

```markdown
## When Individual Mode, Sub-Agents are REQUIRED:

✅ Complex task → Immediately divide with sub-agents
✅ Search/Investigation → Use Explore agent
✅ Planning → Use Plan agent
✅ Parallelizable work → Run multiple agents simultaneously
✅ Independent work → Use background agents

❌ No sub-agent usage = Efficiency drop = Rule violation
```

### 5.3 Parallel Agent Execution

```typescript
// Parallel execution for independent tasks
Task({ subagent_type: "Explore", prompt: "Search src/lib/" })
Task({ subagent_type: "Explore", prompt: "Search src/components/" })
Task({ subagent_type: "Explore", prompt: "Search src/hooks/" })
```

### 5.4 Background Agent Execution

```typescript
// Long-running analysis in background
Task({
  subagent_type: "general-purpose",
  prompt: "Analyze entire codebase architecture",
  run_in_background: true
})

// Check result later
TaskOutput({ task_id: "agent-xxx", block: true })
```

### 5.5 Auto-Trigger Patterns

Sub-agents are automatically triggered when detecting these patterns:

```yaml
triggers:
  korean:
    - "탐색해" → Explore
    - "찾아" → Explore
    - "계획 세워" → Plan
    - "분석해" → general-purpose

  english:
    - "explore" → Explore
    - "search for" → Explore
    - "plan" → Plan
    - "analyze" → general-purpose
```

---

## 6. AI Provider Rules

### 6.1 Claude Code

```yaml
provider_id: claude-code
cli: claude

mandatory_flags:
  - --print                    # Non-interactive mode
  - --output-format json       # Parseable output
  - --no-session-persistence   # NCO manages sessions

recommended:
  - --permission-mode dontAsk
  - --tools [specific tools]
  - --model [model-name]

forbidden:
  - --dangerously-skip-permissions (production)
  - Running without --print
  - --output-format text
```

### 6.2 Codex

```yaml
provider_id: codex
cli: codex

mandatory_flags:
  - --sandbox workspace-write  # Sandboxed execution
  - --json                     # JSON output
  - -C "$WORKSPACE_DIR"        # Workspace directory

recommended:
  - --ask-for-approval on-request
  - --color never

forbidden:
  - --dangerously-bypass-approvals-and-sandbox
  - --sandbox danger-full-access (production)
```

### 6.3 Gemini

```yaml
provider_id: gemini
type: HTTPS API (not CLI)

rate_limits:
  rpm: 15 (free tier)
  tpm: 1,000,000
  rpd: 1,500

api_endpoint: https://generativelanguage.googleapis.com/v1beta/

error_handling:
  quota_exceeded: Wait 10 minutes
  resource_exhausted: Wait 1 minute

security:
  - Store API key in environment variable
  - Never commit API keys
  - Use secure HTTPS only
```

### 6.4 Ollama

```yaml
provider_id: ollama
type: Local LLM runner

models:
  recommended:
    - llama3.3:70b-instruct-q8_0
    - renchris/qwen3-coder:30b-gguf-unsloth
    - gemma3:27b-it-q6_K

  fallback:
    - llama3.1:8b-instruct-q8_0
    - renchris/qwen3-coder:30b-gguf-unsloth

resource_limits:
  max_concurrent: 1  # One model at a time
  timeout: 60s       # Lower than cloud APIs

path_management:
  windows_path: Use forward slashes or escaped backslashes
  wsl_conversion: Required for Windows paths
```

### 6.5 Copilot

```yaml
provider_id: copilot
cli: github-copilot-cli

mandatory_flags:
  - -p, --prompt     # Prompt specification
  - --allow-all-tools
  - --silent

execution:
  pattern: |
    github-copilot-cli -p "$PROMPT" --allow-all-tools --silent

timeout: 90s
```

### 6.6 Cursor Agent

```yaml
provider_id: cursor-agent
type: IDE-integrated

limitations:
  - IDE-only execution
  - Limited NCO integration
  - No direct CLI invocation

mcp_integration:
  - Supports MCP servers
  - Context via MCP protocol

recommended_use:
  - IDE-based development
  - Interactive coding sessions
```

### 6.7 Aider

```yaml
provider_id: aider
type: CLI-based
cli: aider
backend: Gemini API (via litellm)
model: gemini/gemini-2.5-flash
api_key: GEMINI_API_KEY (NCO .env)

execution_pattern: |
  aider --model "gemini/gemini-2.5-flash" --message "$PROMPT" \
        --yes-always --no-git --no-stream --no-pretty

mandatory_flags:
  --yes-always: Auto-approve changes (NCO automation)
  --no-git: NCO manages git operations
  --no-stream: Clean output for parsing
  --no-pretty: Parser-friendly output

options:
  --model: "gemini/gemini-2.5-flash"  # default
  --no-auto-commits: true (NCO manages)
  --no-show-model-warnings: true

strengths:
  - Git-aware code editing
  - Multi-file refactoring (BEST)
  - Automatic code formatting
  - Diff-based changes
  - 100+ programming languages

# NCO Tool Integration (2025-12-31 추가)
nco_integration:
  proxy: scripts/nco-aider-proxy.ts
  library: src/lib/aider-nco-integration.ts

  available_tools: 15
  categories:
    file: [nco_read_file, nco_write_file, nco_edit_file, nco_list_directory]
    search: [nco_search_content, nco_search_files]
    mcp: [nco_list_mcps, nco_execute_mcp]
    skill: [nco_list_skills, nco_get_skill, nco_execute_skill]
    terminal: [nco_terminal]
    chat: [nco_chat_send, nco_chat_parallel, nco_chat_discussion]

  orchestrator_role: worker
  permissions:
    canExecuteMCP: true
    canExecuteSkills: true
    canReadFiles: true
    canWriteFiles: true
    canExecuteTerminal: true
    canDelegateToOthers: false  # Worker 역할
    canSupervise: false

  tool_call_format: |
    \`\`\`nco-tool
    {"tool": "nco_search_content", "parameters": {"query": "useState"}}
    \`\`\`

recommended_use:
  - Large-scale refactoring (⭐⭐⭐⭐⭐)
  - Type migration (⭐⭐⭐⭐⭐)
  - API version upgrade (⭐⭐⭐⭐⭐)
  - Legacy code modernization (⭐⭐⭐⭐⭐)
  - Multi-file changes (⭐⭐⭐⭐⭐)
  - Single bug fix (⭐⭐ - other AIs faster)

documentation:
  - .nco-rules/cli-ai/AIDER-RULES.md
  - .nco-workspace/docs/cli-ai/AIDER-NCO-INTEGRATION.md
  - .nco-workspace/config/cli-ai/aider-config.json

timeout: 180s  # 3분 (NCO 도구 실행 포함)
```

---

## 7. Context & Issue Sharing

### 7.1 Context Synchronization

```yaml
context_storage:
  location: .nco_context/

  files:
    current_task.json:
      - Task ID
      - Current status
      - Assigned AI
      - Files being modified

    ai_assignments.json:
      - AI to task mapping
      - Status per AI
      - Completion timestamps

    shared_findings.json:
      - Discovered issues
      - Solutions found
      - Patterns learned
```

### 7.2 Real-time Status Sharing

```json
{
  "ai": "claude-code",
  "session_id": "sess-xxx",
  "current_task": {
    "id": "task-123",
    "description": "Implementing feature X",
    "type": "implementation",
    "files": ["src/lib/feature.ts"],
    "status": "in_progress",
    "progress": 45
  },
  "dependencies": [
    { "ai": "gemini", "task_id": "task-100", "status": "completed" }
  ],
  "blocking": false,
  "estimated_completion": "2min",
  "timestamp": "2025-12-27T10:00:00Z"
}
```

### 7.3 Status Update Timing

```
Work Start → Immediate share
Progress 10% change → Update
Work Complete → Immediate share
Error Occurred → Immediate share
Blocking State → Immediate share
```

### 7.4 Communication Channels

| Channel | Purpose | Endpoint |
|---------|---------|----------|
| WebSocket | Real-time status | ws://localhost:6201 |
| Redis Pub/Sub | Event broadcast | nco:ai:status |
| REST API | Status query | /api/collaboration/status |

### 7.5 Issue Logging

```json
// .nco-workspace/issue-log.json structure
{
  "issues": [
    {
      "id": "issue-1735257600000",
      "category": "implementation|process|security|performance",
      "severity": "P0|P1|P2",
      "title": "Short description",
      "description": "Detailed description",
      "files": ["affected/files.ts"],
      "ai": "claude-code",
      "status": "open|resolved|wontfix",
      "resolution": "How it was fixed",
      "created_at": "2025-12-27T00:00:00Z",
      "resolved_at": "2025-12-27T01:00:00Z"
    }
  ]
}
```

---

## 8. Problem-Solving Enhancement

### 8.1 Deep Analysis Protocol

```markdown
## Before ANY fix:

1. **Full Execution Flow Analysis**
   - Where is the code called from?
   - Is same logic elsewhere?
   - Can it be overwritten at runtime?

2. **Cross-Verification**
   - After single fix, check ALL related locations
   - After grep search, analyze ALL results
   - Reference latest docs via web search

3. **Root Cause Identification**
   - Find root cause, not surface symptoms
   - Ask "Why?" at least 3 times
   - Understand how the technology works
```

### 8.2 Recurring Issue Protocol

```yaml
when: Same/similar issue occurs 2+ times

mandatory_actions:
  1. /nco-discussion "Root cause analysis for recurring issue"
  2. /nco-consensus "Final solution decision"
  3. Document in learning-data.json

forbidden:
  - Applying same patch repeatedly
  - "It'll work this time" attempts
  - Solo root cause guessing
```

### 8.3 Complex Task Protocol

```yaml
when: 3+ files modified OR new feature OR system integration

mandatory_actions:
  1. /nco-parallel "Analyze implementation approaches"
  2. /nco-discussion "Determine optimal approach"
  3. Divide work and parallel implement
  4. /nco-discussion "Code review"

forbidden:
  - Attempting entire task solo
  - Starting implementation without plan
  - Making decisions without other AI input
```

### 8.4 Failed Task Protocol

```yaml
when: Previous attempt failed or bug occurred

mandatory_actions:
  1. /nco-parallel "Failure cause analysis: [description]"
  2. /nco-discussion "Solution review and verification"

forbidden:
  - Retrying same approach
  - Fixing without cause analysis
  - Solo "fix complete" declaration
```

---

## 9. Verification & Reporting

### 9.1 Verification Checklist by Category

#### Web/UI Modifications

| Item | Method | Required |
|------|--------|----------|
| Page Load | Open in browser | ✅ |
| Element Display | Visual or screenshot | ✅ |
| Link Function | Click to verify | ✅ |
| Image Load | Network tab or visual | ✅ |
| Console Errors | DevTools Console | ✅ |
| Responsive | Various viewport test | ⚠️ |

#### API/Backend Modifications

| Item | Method | Required |
|------|--------|----------|
| Endpoint Response | curl or API client | ✅ |
| Response Format | JSON structure check | ✅ |
| Error Cases | Invalid input test | ✅ |
| Status Codes | 200/400/500 check | ✅ |

#### File Processing Modifications

| Item | Method | Required |
|------|--------|----------|
| File Exists | ls -la | ✅ |
| File Contents | cat/head actual content | ✅ |
| File Path | Relative/absolute accuracy | ✅ |
| Permissions | Read/write check | ⚠️ |

### 9.2 Report Format (MANDATORY)

```markdown
## Modification Summary
- [Modified files and lines]

## Verification Results
- [x] Build: Success
- [x] Lint: Pass
- [x] Tests: N passed
- [ ] Manual verification: [status]

## Verification Evidence
[Screenshot, command output, or specific test results]

## Unresolved Items (if any)
[Problems not yet solved]
```

### 9.3 False Reporting Penalties

```yaml
violations:
  - "grep -c 'pattern' → 0 = 'Fixed'" declaration
  - "CSS file exists = 'Working'" declaration
  - "Code modified = 'Problem solved'" declaration
  - Pattern match only as function verification
  - Browser test skip for UI modifications

consequences:
  - Immediate P0 issue registration
  - Work invalidation
  - Mandatory rework
  - All AI notification
```

---

## 10. Quick Reference

### 10.1 Essential Commands

```bash
# System Status
/nco-status

# AI Collaboration
/nco-parallel "prompt"      # Parallel execution
/nco-discussion "topic"     # Multi-AI discussion
/nco-consensus "topic"      # Agreement process
/nco-broadcast "message"    # Broadcast to all

# Individual AI
/nco-task gemini "prompt"
/nco-task claude-code "prompt"
/nco-task codex "prompt"
/nco-task ollama "prompt"
/nco-task aider "prompt"
```

### 10.2 Essential Verification

```bash
npm run lint && npm run build && npm run test
```

### 10.3 Port Information

```yaml
ports:
  nco_api: 6200          # NCO Gateway
  nco_ws: 6201           # NCO WebSocket
  dashboard: 6260        # Frontend Dev
  n8n: 5678              # Workflow Engine
  redis: 6379            # Cache/Queue
  forbidden: 8080        # ❌ NEVER USE
```

### 10.4 File Locations

```yaml
rules:
  master: .nco-rules/NCO-SUPREME-ORCHESTRATOR-MASTER.md
  collaboration: .nco-rules/MANDATORY-AI-COLLABORATION-RULES.md
  subagent: .nco-rules/MANDATORY-SUBAGENT-COLLABORATION-RULES.md
  debugging: .nco-rules/MANDATORY-DEBUGGING-RULES.md
  honest_report: .nco-rules/MANDATORY-HONEST-REPORTING-RULES.md

context:
  current_task: .nco_context/current_task.json
  ai_assignments: .nco_context/ai_assignments.json
  shared_findings: .nco_context/shared_findings.json

logs:
  issues: .nco-workspace/issue-log.json
  learning: .nco-workspace/learning-data.json
  sessions: .nco-workspace/collaboration/sessions.json
```

### 10.5 Violation Summary

| Violation Type | Severity | Action |
|----------------|----------|--------|
| Core direct modification | P0 | Immediate rollback + issue |
| False reporting | P0 | Work invalidation + issue |
| Completion report without test | P0 | Rework + issue |
| Complex task without collaboration | P1 | Restart with collaboration |
| No checkpoint | P1 | Create checkpoint now |
| Direction deviation | P1 | Goal reconfirmation + correction |
| Progress not shared | P2 | Immediate status update |

---

## 11. Context Lifecycle Management

> **v3.1 신규 추가** - 컨텍스트 비만 및 부패 방지

### 11.1 Context Compression Protocol (컨텍스트 압축 프로토콜)

**When:** `.nco_context/` 내 파일이 500 라인을 초과하거나 토큰 한도에 근접할 때

```yaml
compression_protocol:
  trigger:
    - task_master.md > 500 lines
    - error_log.md > 500 lines
    - Any context file > 100KB
    - Token usage > 80% of limit

  actions:
    1_archive:
      destination: ".nco_context/archive/"
      naming: "{filename}_{YYYY}_{quarter}.md"
      example: "task_log_2025_Q1.md"

    2_summarize:
      keep: "현재 진행 중인 핵심 사항만"
      remove: "완료된 세부 사항"
      format: "요약 + 참조 링크"

    3_forget:
      criteria: "완료 후 1주일 경과"
      scope: "사소한 버그/태스크 정보"
      action: "메인 컨텍스트에서 삭제"
```

### 11.2 Context Rot Prevention (컨텍스트 부패 방지)

```yaml
rot_prevention:
  architecture_sync:
    frequency: "매주 1회"
    executor: "Agent_Arch"
    action: "architecture.md와 실제 파일 트리 비교"
    command: |
      # Sync Check 수행
      diff <(cat .nco_context/architecture.md) <(tree -I node_modules src/)

  outdated_detection:
    triggers:
      - 파일 구조 변경 후 architecture.md 미갱신
      - 삭제된 파일이 컨텍스트에 여전히 참조됨
      - API 스펙과 실제 코드 불일치

  penalty:
    severity: P1
    action: "작업 중단 → 컨텍스트 업데이트 선행"
```

### 11.3 Context File Size Limits

| File | Max Lines | Max Size | Archive Trigger |
|------|-----------|----------|-----------------|
| current_task.json | 200 | 50KB | 초과 시 압축 |
| error_log.md | 500 | 100KB | 초과 시 아카이브 |
| shared_findings.json | 300 | 75KB | 주간 정리 |
| architecture.md | 1000 | 200KB | 변경 시 검증 |

### 11.4 Auto-Cleanup Schedule

```yaml
cleanup_schedule:
  daily:
    - 완료된 태스크 요약 후 상세 내용 삭제
    - 임시 파일 정리

  weekly:
    - architecture.md Sync Check
    - 오래된 이슈 아카이브
    - learning-data.json 중복 제거

  monthly:
    - 전체 컨텍스트 리뷰
    - 아카이브 폴더 정리
    - 사용하지 않는 패턴 삭제
```

---

## 12. Security & Supply Chain Safety

> **v3.1 신규 추가** - 보안 취약점 및 의존성 공급망 보호

### 12.1 Package Installation Rules (패키지 설치 규칙)

**Strict Rule:** 새로운 npm 패키지 설치 시 필수 준수

```yaml
package_installation:
  step_1_verification:
    command: "npm view <package>"
    check:
      - 패키지 존재 여부
      - 최근 업데이트 일자 (6개월 이내 권장)
      - 주간 다운로드 수 (1000+ 권장)
      - Typosquatting 방지 (이름 철자 확인)

  step_2_audit:
    command: "npm audit"
    block_on:
      - critical: 즉시 차단
      - high: 검토 후 결정
    allow_with_review:
      - moderate: 정당화 필요
      - low: 허용

  step_3_justification:
    required_answers:
      - "왜 이 라이브러리가 필요한가?"
      - "기존 라이브러리로 대체 불가능한가?"
      - "라이선스가 프로젝트와 호환되는가?"
      - "유지보수 상태는 어떠한가?"
```

### 12.2 Secret Leak Prevention (시크릿 유출 방지)

```yaml
secret_prevention:
  absolutely_forbidden:
    - API Key를 소스 코드에 하드코딩
    - Password를 console.log에 출력
    - Token을 커밋 메시지에 포함
    - .env 파일 외 장소에 환경 변수 값 저장

  mandatory_checks:
    pre_commit:
      - "git diff --staged | grep -E '(api_key|password|token|secret)'"
      - ".env 파일이 .gitignore에 포함되어 있는지 확인"

    code_review:
      - 환경 변수 사용 여부 확인
      - 하드코딩된 URL/IP 확인
      - 민감 정보 로깅 여부 확인

  safe_patterns:
    ✅: "process.env.API_KEY"
    ✅: "import.meta.env.VITE_SECRET"
    ❌: "const API_KEY = 'sk-xxxxx'"
    ❌: "console.log('password:', password)"
```

### 12.3 Dependency Vulnerability Response

```yaml
vulnerability_response:
  critical:
    action: "즉시 작업 중단"
    escalate: "사용자에게 보고"
    fix: "패치 버전 확인 또는 대체 라이브러리"

  high:
    action: "새 설치 차단"
    review: "기존 사용 검토"
    timeline: "24시간 내 해결"

  moderate:
    action: "경고 로그"
    review: "다음 스프린트에 해결"

  monitoring:
    - "npm audit --production"
    - "snyk test (선택적)"
```

### 12.4 Safe Coding Patterns

```typescript
// ✅ SAFE: Environment variable usage
const apiKey = process.env.GEMINI_API_KEY;
if (!apiKey) throw new Error('API key not configured');

// ❌ UNSAFE: Hardcoded secret
const apiKey = 'AIzaSyB...'; // NEVER DO THIS

// ✅ SAFE: Sanitized logging
console.log('Request to:', url.replace(/key=.*/, 'key=***'));

// ❌ UNSAFE: Secret in logs
console.log('Using API key:', apiKey); // NEVER DO THIS
```

---

## 13. Human Escalation Protocol

> **v3.1 신규 추가** - AI가 스스로 해결 시도 시 잘못된 방향 방지

### 13.1 Stop & Ask Triggers (즉시 멈추고 물어봐야 하는 경우)

```yaml
stop_and_ask:
  trigger_1_ambiguity:
    condition: "사용자 요구사항이 상충되거나 2가지 이상으로 해석될 때"
    action: "추측 금지, 즉시 질문"
    example:
      - "A 기능과 B 기능 중 우선순위가 불분명"
      - "성능 vs 가독성 트레이드오프 결정 필요"

  trigger_2_high_risk:
    condition: "되돌리기 어려운 작업"
    examples:
      - "src/core/ 삭제 또는 대규모 수정"
      - "DB 스키마 드랍(Drop) 또는 마이그레이션"
      - "대규모 리팩토링 (10+ 파일)"
      - "프로덕션 배포 관련 작업"
    action: "사전 승인 필수"

  trigger_3_loop_detection:
    condition: "동일한 에러 수정 시도가 3회 실패"
    action: "계속 시도하지 말고 사용자에게 로그와 함께 보고"
    format: |
      **[Loop Detected - Human Assistance Required]**
      - 시도 횟수: 3회
      - 에러 패턴: [설명]
      - 시도한 방법들: [목록]
      - 로그: [첨부]

  trigger_4_external_dependency:
    condition: "외부 서비스/API 문제로 추정"
    examples:
      - "API 인증 실패"
      - "외부 서버 응답 없음"
      - "Rate limit 해결 불가"
    action: "사용자에게 확인 요청"
```

### 13.2 Decision Request Format (의사결정 요청 형식)

```markdown
## [Decision Required] - 사용자 결정 필요

### Issue (문제 상황)
[구체적인 문제 설명]

### Option A: [선택지 A 제목]
- **장점:** [장점 나열]
- **단점:** [단점 나열]
- **예상 소요:** [시간/노력]

### Option B: [선택지 B 제목]
- **장점:** [장점 나열]
- **단점:** [단점 나열]
- **예상 소요:** [시간/노력]

### Option C: [다른 접근법] (선택적)
- **장점:** [장점 나열]
- **단점:** [단점 나열]

### AI Recommendation (AI 추천)
**추천:** Option [X]
**이유:** [추천 근거]

### Awaiting Your Decision
위 옵션 중 선택해 주시거나, 다른 방향을 제시해 주세요.
```

### 13.3 Escalation Priority Matrix

| Situation | Wait Time | Action |
|-----------|-----------|--------|
| 보안 취약점 발견 | 즉시 | 작업 중단 + 사용자 알림 |
| 3회 연속 실패 | 즉시 | 루프 탐지 보고 |
| 요구사항 불명확 | 즉시 | 명확화 질문 |
| 아키텍처 결정 | 진행 전 | 승인 요청 |
| 비용 발생 작업 | 진행 전 | 예산 확인 |
| 외부 API 문제 | 5분 대기 후 | 에스컬레이션 |

### 13.4 What NOT to Escalate (에스컬레이션 불필요)

```yaml
do_not_escalate:
  - 일반적인 코드 에러 (자체 수정 가능)
  - 린트/타입 에러 (자동 수정)
  - 명확한 버그 수정
  - 문서화 작업
  - 테스트 작성
  - 소규모 리팩토링 (3 파일 이하)

  self_solve_limit:
    max_attempts: 3
    then: "에스컬레이션"
```

---

## 14. Resource Budgeting

> **v3.1 신규 추가** - 무한 루프 및 비용 과다 방지

### 14.1 Execution Budget per Task (태스크별 실행 예산)

```yaml
task_budget:
  max_steps:
    default: 15
    complex_task: 25
    simple_task: 8

  step_exceeded_action:
    at_limit: "경고 표시"
    over_limit: "강제 일시정지"
    report: "사용자에게 진행 상황 보고"

  token_budget:
    warning_threshold: 80%
    pause_threshold: 95%
    action_at_threshold:
      - "컨텍스트 압축 시도"
      - "불필요한 히스토리 제거"
      - "사용자에게 알림"
```

### 14.2 API Cost Control (API 비용 제어)

```yaml
cost_control:
  per_session:
    gemini_calls: 50
    claude_calls: 30
    openai_calls: 30 (codex via)

  warnings:
    at_50%: "절반 사용 알림"
    at_80%: "경고 + 효율화 제안"
    at_100%: "세션 일시정지 + 승인 요청"

  cost_optimization:
    - "Explore 에이전트는 Haiku 모델 사용 (저비용)"
    - "간단한 검색은 로컬 Ollama 우선"
    - "캐시 가능한 결과는 재사용"
```

### 14.3 Loop Detection & Prevention (루프 탐지 및 방지)

```yaml
loop_detection:
  patterns:
    - 동일 파일 3회 이상 수정
    - 같은 에러 메시지 3회 반복
    - 동일 도구 5회 연속 호출
    - 이전 상태로 롤백 후 재시도 반복

  prevention:
    on_detection:
      1. 즉시 현재 작업 일시정지
      2. 루프 원인 분석
      3. 사용자에게 보고 (Human Escalation)

    auto_break:
      max_same_file_edits: 5
      max_same_error: 3
      max_tool_calls: 20
```

### 14.4 Zombie Process Cleanup (좀비 프로세스 정리)

```yaml
cleanup_on_session_start:
  step_0_additions:
    check_processes:
      - "이전 세션의 node 프로세스 확인"
      - "꼬인 git lock 파일 확인"
      - "열린 파일 핸들 확인"

    cleanup_commands:
      git_lock: "rm -f .git/index.lock"
      node_orphans: "pkill -f 'node.*nco' (신중히)"
      temp_files: "rm -rf .nco_context/tmp/*"

  verification:
    - "git status 정상 확인"
    - "npm run dev 실행 가능 확인"
    - "API 응답 정상 확인"
```

### 14.5 Resource Monitoring Dashboard

```yaml
monitoring_metrics:
  display_on_status:
    - "현재 Step: X/15"
    - "토큰 사용량: XX%"
    - "API 호출: gemini(X), claude(Y)"
    - "세션 경과 시간: HH:MM"
    - "에러 발생 횟수: N"

  alerts:
    yellow: "예산 50% 사용"
    orange: "예산 80% 사용"
    red: "예산 초과 임박"
```

### 14.6 Budget Exceeded Protocol

```markdown
## [Budget Alert] - 리소스 예산 주의

### Current Status
- **Steps Used:** 14/15 (93%)
- **Token Usage:** 82%
- **API Calls:** gemini(45/50), claude(28/30)

### Options
1. **Continue with Caution:** 남은 예산으로 완료 시도
2. **Pause & Report:** 현재까지 진행 상황 보고 후 일시정지
3. **Optimize & Continue:** 컨텍스트 압축 후 계속

### Recommendation
[AI의 권장 사항]

### Awaiting Instruction
계속 진행하시겠습니까?
```

---

## Appendix A: Session Management

### Session Lifecycle

```
Create → Active → (Pause) → Complete/Fail
```

### Mandatory Session Rules

```yaml
session_rules:
  creation:
    - POST /api/collaboration/sessions
    - Record unique session_id

  completion:
    - POST /api/collaboration/sessions/{id}/complete
    - MUST complete before ending work

  forbidden:
    - Leaving session in 'active' state
    - Ending without completion
    - Creating new session before completing previous
```

---

## Appendix B: AI-Specific Quick Reference

### Claude Code Quick Rules
```bash
# MANDATORY
claude --print --output-format json --no-session-persistence "prompt"

# FORBIDDEN
claude "prompt"  # Interactive mode
```

### Codex Quick Rules
```bash
# MANDATORY
codex exec --json --sandbox workspace-write -C "$DIR" "prompt"

# FORBIDDEN
codex --dangerously-bypass-approvals-and-sandbox
```

### Gemini Quick Rules
```yaml
# API call requirements
- Use HTTPS only
- Include API key in header
- Handle rate limits (15 RPM free tier)
- Retry with exponential backoff
```

### Ollama Quick Rules
```bash
# Check model status
ollama list

# Run with resource awareness
# Only 1 concurrent model
# 60s timeout max
```

---

## Document Information

| Field | Value |
|-------|-------|
| Version | 3.1.0 |
| Created | 2025-12-27 |
| Author | NCO System + Claude Code (Opus 4.5) |
| Status | ENFORCED |
| Scope | All NCO AI Agents |
| Review Cycle | On major NCO update |
| Update Policy | 항상 업데이트 가능, 모든 AI 세션 시작 시 최우선 참조 |

---

## Change History

| Version | Date | Changes |
|---------|------|---------|
| 1.0.0 | 2025-12-22 | Initial rules |
| 2.0.0 | 2025-12-24 | Enhanced collaboration, sub-agent rules |
| 3.0.0 | 2025-12-27 | Full integration with 6-Step Protocol, all AI rules, comprehensive orchestration |
| 3.1.0 | 2025-12-27 | **Production-Level 강화**: Context Lifecycle Management, Security & Supply Chain Safety, Human Escalation Protocol, Resource Budgeting 추가 |

---

## v3.1 신규 섹션 요약

| Section | Purpose | Key Features |
|---------|---------|--------------|
| 11. Context Lifecycle | 컨텍스트 비만/부패 방지 | 압축 프로토콜, 아카이브, 자동 정리 |
| 12. Security & Safety | 보안 취약점/공급망 보호 | 패키지 검증, 시크릿 유출 방지 |
| 13. Human Escalation | AI 잘못된 방향 방지 | Stop & Ask 트리거, 의사결정 형식 |
| 14. Resource Budgeting | 무한 루프/비용 과다 방지 | 실행 예산, 루프 탐지, 좀비 정리 |

---

**This document is the SUPREME source of truth for all NCO AI operations.**
**All agents MUST comply with these rules without exception.**
**Violations result in P0 issues and work invalidation.**

**이 문서는 항상 업데이트 가능하며, 모든 AI는 세션 시작 시 이 문서를 가장 먼저 참조해야 합니다.**
