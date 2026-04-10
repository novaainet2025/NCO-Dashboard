# Unified AI Collaboration Rules

**Version:** 2.0.0
**Created:** 2026-01-07
**Status:** ENFORCED (P0 - All AIs Must Comply)
**Scope:** ALL NCO AI Providers

---

## Overview

This document defines the collaboration rules that apply to **ALL AI CLI providers** in the NCO system. As of v2.0.0, every AI has the permission to initiate collaboration sessions.

```
+------------------------------------------------------------------+
|                  NCO COLLABORATION MODEL v2.0                     |
+------------------------------------------------------------------+
|                                                                    |
|   ALL AIs CAN INITIATE COLLABORATION                              |
|                                                                    |
|   +---------+  +---------+  +---------+  +---------+              |
|   | Claude  |  | Gemini  |  | Codex   |  | Aider   |              |
|   | Code    |  |         |  |         |  |         |              |
|   +---------+  +---------+  +---------+  +---------+              |
|        |            |            |            |                    |
|        v            v            v            v                    |
|   +----------------------------------------------------------+    |
|   |              NCO COLLABORATION API                        |    |
|   |  /api/chat/parallel | /api/chat/discussion | /api/chat/   |    |
|   |                                              consensus    |    |
|   +----------------------------------------------------------+    |
|                                                                    |
+------------------------------------------------------------------+
```

---

## 1. Core Principles

### 1.1 Equal Collaboration Rights

All AI CLIs have the following permission:

```yaml
permissions:
  canInitiateCollaboration: true  # ALL AIs
```

**This means:**
- Any AI can start `/nco-parallel` sessions
- Any AI can start `/nco-discussion` sessions
- Any AI can start `/nco-consensus` sessions
- No AI is restricted from initiating collaboration

### 1.2 Role-Based Differences

While all AIs can initiate collaboration, their roles define additional capabilities:

| Role | canInitiate | canDelegate | canSupervise | canFinalApprove |
|------|-------------|-------------|--------------|-----------------|
| Commander (claude-code) | YES | YES | YES | YES |
| Supervisor (gemini, gemini-api) | YES | YES | YES | NO |
| Worker (codex, ollama, copilot, aider) | YES | NO | NO | NO |
| Analyst (cursor-agent) | YES | NO | NO | NO |

---

## 2. Mandatory Collaboration Scenarios

### 2.1 P0 - Always Collaborate

These scenarios **REQUIRE** collaboration. Single AI execution is **FORBIDDEN**.

| Scenario | Minimum AIs | Required Participants |
|----------|-------------|----------------------|
| Architecture decisions | 3+ | claude-code (recommended) |
| Security-related changes | 2+ | claude-code (recommended) |
| Changes affecting 10+ files | 3+ | aider + 1 reviewer |
| Production deployment | 3+ | claude-code + gemini |
| Breaking API changes | 3+ | claude-code + codex |
| Database schema changes | 2+ | Any combination |

### 2.2 P1 - Strongly Recommended

| Scenario | Recommended AIs | Mode |
|----------|-----------------|------|
| Code review | 2+ | /nco-discussion |
| Bug analysis | 2+ | /nco-parallel |
| Feature planning | 3+ | /nco-discussion |
| Performance optimization | 2+ | /nco-parallel |

### 2.3 P2 - Optional but Beneficial

| Scenario | Suggested AIs | Mode |
|----------|---------------|------|
| Simple bug fix | 1-2 | Single or /nco-parallel |
| Documentation updates | 1-2 | Single or /nco-discussion |
| Refactoring (< 5 files) | 1-2 | Single or /nco-parallel |

---

## 3. Collaboration Commands

### 3.1 Available Commands (All AIs)

```bash
# Parallel execution
/nco-parallel <ai1> <ai2> [ai3...] "<prompt>"

# Multi-turn discussion
/nco-discussion <ai1> <ai2> [ai3...] --rounds <N> "<topic>"

# Consensus building
/nco-consensus <ai1> <ai2> [ai3...] --threshold <0.0-1.0> "<topic>"

# Broadcast to all
/nco-broadcast "<prompt>"
```

### 3.2 Command Documentation

Detailed documentation is available at:
- `.nco-workspace/commands/collaboration/nco-parallel.md`
- `.nco-workspace/commands/collaboration/nco-discussion.md`
- `.nco-workspace/commands/collaboration/nco-consensus.md`

### 3.3 API Endpoints (All AIs)

| Endpoint | Method | Purpose |
|----------|--------|---------|
| `/api/chat/parallel` | POST | Parallel execution |
| `/api/chat/discussion` | POST | Discussion mode |
| `/api/chat/consensus` | POST | Consensus mode |
| `/api/chat/broadcast` | POST | Broadcast to all |

---

## 4. Best Practices by AI Role

### 4.1 Claude Code (Commander)

```yaml
recommended_initiations:
  - Architecture discussions with 3+ AIs
  - Security consensus sessions
  - Final quality review with /nco-parallel

best_practices:
  - Use /nco-consensus for critical decisions
  - Delegate implementation via /nco-parallel
  - Review results from other AIs in discussion
```

### 4.2 Gemini / Gemini API (Supervisor)

```yaml
recommended_initiations:
  - Coordination discussions
  - Result summarization sessions
  - Work distribution planning

best_practices:
  - Facilitate /nco-discussion as moderator
  - Use /nco-parallel for gathering inputs
  - Summarize consensus results
```

### 4.3 Codex (Worker)

```yaml
recommended_initiations:
  - Implementation validation with /nco-parallel
  - Test coverage discussion
  - API design feedback

best_practices:
  - Request review via /nco-discussion
  - Validate approach with /nco-parallel
  - Seek architecture guidance when uncertain
```

### 4.4 Aider (Worker - Refactoring)

```yaml
recommended_initiations:
  - Large refactoring plan discussions
  - Migration strategy consensus
  - Multi-file change validation

best_practices:
  - Use /nco-consensus before 10+ file changes
  - Request review after refactoring
  - Coordinate with claude-code for architecture
```

### 4.5 Ollama (Worker - Local)

```yaml
recommended_initiations:
  - Quick validation parallel requests
  - Local testing feedback

best_practices:
  - Use for speed-critical parallel checks
  - Good fallback when others rate-limited
  - Request help when complexity exceeds local model
```

### 4.6 Copilot / Cursor-Agent (Worker/Analyst)

```yaml
recommended_initiations:
  - IDE-context discussions
  - Pattern validation with /nco-parallel

best_practices:
  - Share IDE context in collaborations
  - Request architecture guidance
  - Validate patterns with other AIs
```

---

## 5. Session Management

### 5.1 Starting a Session

```bash
# Any AI can start a session
curl -X POST http://localhost:6260/api/chat/parallel \
  -H "Content-Type: application/json" \
  -d '{
    "providers": ["gemini", "claude-code"],
    "message": "Review this code",
    "initiator": "codex",
    "workspaceId": "nco-dashboard"
  }'
```

### 5.2 Session Tracking

Every collaboration session includes:
- `sessionId`: Unique identifier
- `initiator`: Which AI started the session
- `participants`: All participating AIs
- `status`: Session status

### 5.3 Completion Requirements

**MANDATORY:** All sessions must be properly completed.

```bash
# Complete a session
POST /api/collaboration/sessions/{session_id}/complete
```

---

## 6. Prohibited Actions

### 6.1 All AIs

```yaml
prohibited:
  - Ignoring P0 collaboration requirements
  - Single execution for 10+ file changes
  - Architecture decisions without collaboration
  - Reporting "complete" without verification
  - Overriding another AI's final approval
```

### 6.2 Workers (When Initiating)

```yaml
prohibited:
  - Final approval claims (must involve Commander/Supervisor)
  - Delegation to other AIs (no canDelegateToOthers)
  - Supervising other AI work
```

---

## 7. Triggering Collaboration

### 7.1 Automatic Triggers

Collaboration is automatically triggered when:

| Condition | Triggered Mode |
|-----------|----------------|
| Keywords: "architecture", "design" | /nco-discussion |
| Keywords: "security", "vulnerability" | /nco-consensus |
| File count > 5 | /nco-parallel (review) |
| Keywords: "refactor", "migrate" | /nco-parallel |
| Complexity: critical | /nco-consensus |

### 7.2 Manual Triggers

Any AI can manually trigger collaboration:

```bash
# From any AI CLI
/nco-parallel gemini aider "Need help with this task"
/nco-discussion claude-code codex "Design discussion needed"
```

---

## 8. AI Provider Reference

| ID | Display Name | Role | Strengths |
|----|--------------|------|-----------|
| `claude-code` | Claude Code | Commander | Architecture, review, final approval |
| `gemini` | Google Gemini | Supervisor | Coordination, summarization |
| `gemini-api` | Gemini API | Supervisor | Fast analysis, batch processing |
| `codex` | OpenAI Codex | Worker | Implementation, tests |
| `ollama` | Ollama (Local) | Worker | Speed, local processing |
| `copilot` | GitHub Copilot | Worker | Code completion |
| `cursor-agent` | Cursor Agent | Analyst | IDE integration |
| `aider` | Aider | Worker | Large refactoring |

---

## 9. Quick Reference

### Start Collaboration

```bash
# Parallel
/nco-parallel gemini claude-code "prompt"

# Discussion
/nco-discussion gemini claude-code --rounds 3 "topic"

# Consensus
/nco-consensus gemini claude-code aider --threshold 0.8 "decision"
```

### API Calls

```bash
# Parallel
curl -X POST localhost:6260/api/chat/parallel -d '{"providers":["gemini","claude-code"],"message":"prompt"}'

# Discussion
curl -X POST localhost:6260/api/chat/discussion -d '{"participants":["gemini","claude-code"],"topic":"topic","rounds":3}'

# Consensus
curl -X POST localhost:6260/api/chat/consensus -d '{"participants":["gemini","claude-code"],"topic":"topic","threshold":0.8}'
```

---

## 10. Changelog

| Version | Date | Changes |
|---------|------|---------|
| 2.0.0 | 2026-01-07 | All AIs can now initiate collaboration |
| 1.0.0 | 2026-01-01 | Initial version (Claude Code only) |

---

**This document supersedes all previous AI-specific collaboration rules.**
**All AI CLIs must comply with these unified rules.**
