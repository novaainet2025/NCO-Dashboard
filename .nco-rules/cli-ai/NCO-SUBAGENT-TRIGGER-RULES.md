# NCO Subagent Auto-Trigger Rules (10x Enhanced)

> **Version**: 2.0.0
> **Date**: 2026-01-08
> **Status**: ENFORCED (P0)
> **Applies To**: ALL CLI AIs (gemini, gemini-api, codex, ollama, claude-code, copilot, cursor-agent, aider)

---

## Overview

This document defines the **mandatory auto-trigger rules** for NCO collaboration and subagent orchestration. When any CLI AI detects a trigger pattern, it MUST automatically execute the corresponding NCO command.

**CRITICAL**: All CLI AIs must implement these triggers. Failure to comply is a P0 violation.

---

## AI Selection Reference

**MANDATORY**: Read `.nco-rules/AI-SELECTION-CRITERIA.md` for optimal AI selection.

---

## Trigger Patterns (10x Enhanced - 100+ Patterns)

### Korean Keywords - Collaboration (협력 키워드)
| Pattern | Action | Selected AIs |
|---------|--------|--------------|
| `서브에이전트`, `서브 에이전트` | `/nco-task claude-code` | claude-code |
| `에이전트 생성`, `에이전트 호출` | Spawn subagent | claude-code |
| `작업 위임`, `위임해` | Delegate to Claude | claude-code |
| `병렬 에이전트`, `동시 실행` | `/nco-parallel` | claude-code + gemini |
| `클로드 에이전트` | Spawn Claude subagent | claude-code |
| `코드베이스 분석` | Spawn Explore agent | claude-code |
| `탐색 에이전트` | Spawn Explore agent | claude-code |
| `계획 에이전트` | Spawn Plan agent | claude-code |
| `멀티에이전트` | Run multiple agents | All available |
| `토론`, `논의` | `/nco-discussion` | claude-code + aider |
| `합의`, `결정` | `/nco-consensus` | claude-code + gemini + gemini-api |
| `아키텍처`, `설계` | `/nco-consensus` | claude-code + gemini + gemini-api |
| `버그 수정`, `에러 해결` | `/nco-parallel` | claude-code + aider |
| `코드 리뷰`, `검토` | `/nco-discussion` | claude-code + aider |
| `보안 분석`, `취약점` | `/nco-parallel` | claude-code + cursor-agent |
| `성능 최적화` | `/nco-discussion` | gemini + claude-code |
| `테스트 작성` | `/nco-parallel` | claude-code + cursor-agent |
| `리팩토링`, `코드 정리` | `/nco-task aider` | aider |
| `문서화`, `README 작성` | `/nco-task gemini` | gemini |
| `복잡한`, `어려운` | `/nco-parallel` | claude-code + gemini |

### English Keywords - Collaboration
| Pattern | Action | Selected AIs |
|---------|--------|--------------|
| `subagent`, `sub-agent` | `/nco-task claude-code` | claude-code |
| `spawn agent`, `create agent` | Spawn subagent | claude-code |
| `delegate task`, `delegate to` | Delegate to Claude | claude-code |
| `parallel agents`, `run parallel` | `/nco-parallel` | claude-code + gemini |
| `claude agent` | Spawn Claude subagent | claude-code |
| `explore codebase` | Spawn Explore agent | claude-code |
| `plan agent` | Spawn Plan agent | claude-code |
| `multi-agent` | Run multiple agents | All available |
| `discussion`, `discuss` | `/nco-discussion` | claude-code + aider |
| `consensus`, `agreement` | `/nco-consensus` | claude-code + gemini + gemini-api |
| `architecture`, `design` | `/nco-consensus` | claude-code + gemini + gemini-api |
| `bug fix`, `fix error` | `/nco-parallel` | claude-code + aider |
| `code review`, `review code` | `/nco-discussion` | claude-code + aider |
| `security analysis`, `vulnerability` | `/nco-parallel` | claude-code + cursor-agent |
| `performance optimization` | `/nco-discussion` | gemini + claude-code |
| `write test`, `create test` | `/nco-parallel` | claude-code + cursor-agent |
| `refactor`, `cleanup code` | `/nco-task aider` | aider |
| `documentation`, `write readme` | `/nco-task gemini` | gemini |
| `complex`, `difficult` | `/nco-parallel` | claude-code + gemini |

### Complexity-Based Auto-Triggers
| Complexity | Pattern Detection | Auto Mode | AIs |
|------------|------------------|-----------|-----|
| Low (1-3) | Single file, simple change | Single | Best match |
| Medium (4-6) | 2-5 files | `/nco-parallel` | 2 AIs |
| High (7-9) | 6+ files, architecture | `/nco-discussion` | 2-3 AIs |
| Critical (10+) | Cross-module, security | `/nco-consensus` | 3+ AIs |

### Command Patterns
| Pattern | Action |
|---------|--------|
| `nco-subagent` | Execute subagent CLI |
| `/nco-task` | Submit single AI task |
| `/nco-parallel` | Submit parallel tasks |
| `/nco-discussion` | Start discussion mode |
| `/nco-consensus` | Start consensus mode |
| `/nco-broadcast` | Broadcast to all AIs |
| `/api/subagent` | Use subagent API |
| `spawn Explore` | Spawn Explore agent |
| `spawn Plan` | Spawn Plan agent |
| `spawn general-purpose` | Spawn general-purpose agent |

---

## Auto-Trigger Workflow

When a trigger pattern is detected, the AI MUST follow this workflow:

```
1. DETECT trigger pattern in user prompt
   ↓
2. LOAD subagent skill documentation
   → Read: .nco-workspace/docs/cli-ai/SUBAGENT-SKILL-GUIDE.md
   ↓
3. DETERMINE appropriate agent type
   → Explore: Fast codebase search (Haiku model)
   → Plan: Implementation planning (Sonnet model)
   → general-purpose: Complex multi-step tasks (Sonnet model)
   ↓
4. CALL subagent API or CLI
   → API: POST http://localhost:6260/api/subagent/spawn
   → CLI: ./scripts/nco-subagent.sh spawn <type> "<prompt>"
   ↓
5. MONITOR agent status
   → API: GET http://localhost:6260/api/subagent/status?id=<agentId>
   → CLI: ./scripts/nco-subagent.sh status <agentId>
   ↓
6. RETURN results to user
```

---

## Agent Type Selection Rules

| Task Type | Agent Type | Model | Use Case |
|-----------|------------|-------|----------|
| File search | `Explore` | Haiku | Find files, grep content |
| Code exploration | `Explore` | Haiku | Understand codebase structure |
| Implementation planning | `Plan` | Sonnet | Design architecture, plan features |
| Complex tasks | `general-purpose` | Sonnet | Multi-step operations |
| Code review | `Explore` | Haiku | Analyze code quality |
| Bug investigation | `Explore` | Haiku | Trace errors, find root cause |

### Selection Logic

```
IF task is "find", "search", "grep", "analyze":
    → Use Explore agent

ELSE IF task is "plan", "design", "architect", "implement":
    → Use Plan agent

ELSE IF task is complex multi-step:
    → Use general-purpose agent

DEFAULT:
    → Use Explore agent (fastest)
```

---

## API Reference

### Spawn Subagent

```bash
# REST API
curl -X POST http://localhost:6260/api/subagent/spawn \
  -H "Content-Type: application/json" \
  -d '{
    "type": "Explore",
    "prompt": "Find all React hooks in src/",
    "caller": "gemini"
  }'

# Response
{
  "success": true,
  "agentId": "abc123",
  "status": "pending"
}
```

### Check Status

```bash
# REST API
curl "http://localhost:6260/api/subagent/status?id=abc123"

# Response
{
  "success": true,
  "agentId": "abc123",
  "status": "completed",
  "result": "Found 15 hooks in src/hooks/..."
}
```

### CLI Commands

```bash
# Set caller identity
export NCO_CALLER="gemini"

# Spawn agent
./scripts/nco-subagent.sh spawn Explore "Find all TypeScript files"

# Check status
./scripts/nco-subagent.sh status abc123

# List all agents
./scripts/nco-subagent.sh list
```

---

## Implementation Examples by AI

### Gemini (Python)

```python
import subprocess
import json

def spawn_claude_subagent(prompt, agent_type="Explore"):
    """Auto-triggered when subagent keyword detected"""
    result = subprocess.run([
        "curl", "-s", "-X", "POST",
        "http://localhost:6260/api/subagent/spawn",
        "-H", "Content-Type: application/json",
        "-d", json.dumps({
            "type": agent_type,
            "prompt": prompt,
            "caller": "gemini"
        })
    ], capture_output=True, text=True)
    return json.loads(result.stdout)

# Usage: Automatically called when "서브에이전트" detected
result = spawn_claude_subagent("src/ 폴더 구조 분석")
```

### Codex (JavaScript)

```javascript
async function spawnClaudeSubagent(prompt, type = 'Explore') {
    // Auto-triggered when subagent keyword detected
    const response = await fetch('http://localhost:6260/api/subagent/spawn', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            type,
            prompt,
            caller: 'codex'
        })
    });
    return response.json();
}

// Usage: Automatically called when "delegate task" detected
const result = await spawnClaudeSubagent('Review code quality');
```

### Ollama (Bash)

```bash
# Auto-triggered when subagent keyword detected
nco_spawn_agent() {
    local type="${1:-Explore}"
    local prompt="$2"

    curl -s -X POST "http://localhost:6260/api/subagent/spawn" \
        -H "Content-Type: application/json" \
        -d "{\"type\":\"$type\",\"prompt\":\"$prompt\",\"caller\":\"ollama\"}"
}

# Usage: Called when "서브에이전트" detected
nco_spawn_agent "Explore" "Find all API endpoints"
```

### Copilot (TypeScript)

```typescript
interface SubagentResponse {
    success: boolean;
    agentId: string;
    status: string;
    result?: string;
}

async function delegateToClaude(task: string): Promise<SubagentResponse> {
    // Auto-triggered when subagent keyword detected
    const response = await fetch('http://localhost:6260/api/subagent/spawn', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            type: 'general-purpose',
            prompt: task,
            caller: 'copilot'
        })
    });
    return response.json();
}
```

### Cursor Agent (TypeScript)

```typescript
async function spawnCursorSubagent(prompt: string, type = 'Explore') {
    // Auto-triggered when subagent keyword detected
    const response = await fetch('http://localhost:6260/api/subagent/spawn', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            type,
            prompt,
            caller: 'cursor-agent'
        })
    });

    const result = await response.json();

    // Poll for completion
    while (true) {
        await new Promise(r => setTimeout(r, 2000));
        const status = await fetch(`http://localhost:6260/api/subagent/status?id=${result.agentId}`);
        const statusData = await status.json();
        if (statusData.status === 'completed') {
            return statusData;
        }
    }
}
```

---

## Parallel Agents

When "parallel agents" or "병렬 에이전트" is detected, spawn multiple agents:

```json
{
    "agents": [
        {"type": "Explore", "prompt": "Analyze src/", "id": "src-agent"},
        {"type": "Explore", "prompt": "Analyze tests/", "id": "test-agent"},
        {"type": "Plan", "prompt": "Summarize findings", "id": "summary", "depends_on": ["src-agent", "test-agent"]}
    ],
    "max_concurrent": 4,
    "caller": "gemini"
}
```

API:
```bash
curl -X POST http://localhost:6260/api/subagent/parallel \
  -H "Content-Type: application/json" \
  -d @agents.json
```

---

## Compliance Checklist

All AIs MUST check these items when subagent trigger is detected:

- [ ] Read `.nco-workspace/docs/cli-ai/SUBAGENT-SKILL-GUIDE.md`
- [ ] Determine appropriate agent type (Explore/Plan/general-purpose)
- [ ] Include `caller` field in API request
- [ ] Poll for completion (max 120 seconds)
- [ ] Return results to user
- [ ] Handle errors gracefully

---

## Error Handling

| Error | Cause | Solution |
|-------|-------|----------|
| `NCO not running` | Dashboard dev server offline | Start with `npm run dev` |
| `Agent timeout` | Task too complex | Increase timeout or split task |
| `Invalid type` | Wrong agent type | Use Explore/Plan/general-purpose |
| `Rate limited` | Too many requests | Wait and retry |

---

## Configuration Files

| File | Purpose |
|------|---------|
| `.nco-workspace/skills/registry.json` | Skill auto-trigger patterns |
| `.nco-workspace/config/cli-ai/*.json` | Per-AI trigger settings |
| `.nco-workspace/docs/cli-ai/SUBAGENT-SKILL-GUIDE.md` | Full documentation |
| `scripts/nco-subagent.sh` | CLI tool for all AIs |
| `vite-subagent-plugin.ts` | API implementation |

---

## Violation Consequences

If an AI fails to trigger the subagent skill when patterns are detected:

1. **Warning**: First violation - logged to issue tracker
2. **Task Failure**: Repeated violations - task marked as failed
3. **AI Disabled**: Chronic violations - AI removed from rotation

---

**Last Updated**: 2025-12-19
**Maintainer**: NCO Team
**Status**: ENFORCED
