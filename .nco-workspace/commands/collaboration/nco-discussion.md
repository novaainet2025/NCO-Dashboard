# NCO Discussion - Multi-AI Discussion Mode

**Command:** `/nco-discussion`
**Available to:** ALL AI CLIs (Claude Code, Gemini, Codex, Ollama, Copilot, Cursor-Agent, Aider)
**Permission:** `canInitiateCollaboration: true` (All AIs have this permission)

---

## Description

Start a multi-turn discussion between multiple AI providers. AIs take turns responding, building on each other's insights. Any AI CLI can initiate this collaboration mode.

## Usage

### From Any CLI

```bash
# Syntax
/nco-discussion <ai1> <ai2> [ai3...] --rounds <N> "<topic>"

# Examples
/nco-discussion gemini claude-code --rounds 3 "How should we refactor the auth module?"
/nco-discussion codex aider gemini --rounds 2 "Best approach for database migration"
/nco-discussion ollama cursor-agent --rounds 2 "Debug strategy for memory leak"
```

### Via API (All CLIs)

```bash
curl -X POST http://localhost:6260/api/chat/discussion \
  -H "Content-Type: application/json" \
  -d '{
    "participants": ["gemini", "claude-code", "aider"],
    "topic": "Architecture decision for new feature",
    "rounds": 3,
    "initiator": "YOUR_CLI_ID",
    "workspaceId": "nco-dashboard"
  }'
```

**Important:** Set `initiator` to your CLI ID to track which AI started the discussion.

## Parameters

| Parameter | Required | Default | Description |
|-----------|----------|---------|-------------|
| `participants` | Yes | - | Array of AI provider IDs |
| `topic` | Yes | - | Discussion topic or question |
| `rounds` | No | 2 | Number of discussion rounds |
| `initiator` | No | - | CLI that started the discussion |
| `workspaceId` | No | current | Workspace context |

## Discussion Flow

```
Round 1:
  AI-1 → Initial perspective
  AI-2 → Response to AI-1
  AI-3 → Response to both

Round 2:
  AI-1 → Builds on all previous
  AI-2 → Adds new insights
  AI-3 → Synthesizes discussion

Final Summary:
  Moderator → Summarizes key points and conclusions
```

## When to Use

- **Architecture Decisions**: Multiple perspectives on design
- **Code Review**: Thorough analysis with different viewpoints
- **Problem Analysis**: Deep dive into complex issues
- **Feature Planning**: Collaborative design discussions

## Recommended AI Combinations

| Use Case | Recommended Participants |
|----------|-------------------------|
| Architecture | claude-code, gemini, aider |
| Code Quality | claude-code, codex, cursor-agent |
| Performance | ollama, gemini, aider |
| Security | claude-code, gemini, codex |
| Refactoring | aider, claude-code, gemini |

## Response Format

```json
{
  "sessionId": "uuid",
  "initiator": "codex",
  "topic": "How to implement caching",
  "participants": ["gemini", "claude-code"],
  "rounds": 2,
  "status": "in_progress",
  "messages": [
    {
      "round": 1,
      "participant": "gemini",
      "content": "...",
      "timestamp": "2026-01-07T10:00:00Z"
    }
  ]
}
```

## Best Practices

1. **Choose 2-4 Participants**: More isn't always better
2. **Set Appropriate Rounds**: 2-3 rounds for most topics
3. **Include Diverse Roles**: Mix Commander/Supervisor/Worker perspectives
4. **Define Clear Topic**: Specific questions get better discussions

---

**Version:** 2.0.0
**Updated:** 2026-01-07
**Change:** All AI CLIs can now initiate discussion mode
