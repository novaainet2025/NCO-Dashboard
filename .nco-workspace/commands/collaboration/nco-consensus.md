# NCO Consensus - Multi-AI Agreement Mode

**Command:** `/nco-consensus`
**Available to:** ALL AI CLIs (Claude Code, Gemini, Codex, Ollama, Copilot, Cursor-Agent, Aider)
**Permission:** `canInitiateCollaboration: true` (All AIs have this permission)

---

## Description

Start a consensus-building session where multiple AIs discuss until they reach agreement on a topic. The session continues until the consensus threshold is met. Any AI CLI can initiate this collaboration mode.

## Usage

### From Any CLI

```bash
# Syntax
/nco-consensus <ai1> <ai2> [ai3...] --threshold <0.0-1.0> "<topic>"

# Examples
/nco-consensus gemini claude-code aider --threshold 0.8 "Should we use Redux or Zustand?"
/nco-consensus codex ollama --threshold 0.9 "Best error handling pattern"
/nco-consensus cursor-agent gemini claude-code --threshold 0.75 "API design approach"
```

### Via API (All CLIs)

```bash
curl -X POST http://localhost:6260/api/chat/consensus \
  -H "Content-Type: application/json" \
  -d '{
    "participants": ["gemini", "claude-code", "codex"],
    "topic": "Which caching strategy should we use?",
    "threshold": 0.8,
    "maxRounds": 5,
    "initiator": "YOUR_CLI_ID",
    "workspaceId": "nco-dashboard"
  }'
```

**Important:** Set `initiator` to your CLI ID to track which AI started the consensus.

## Parameters

| Parameter | Required | Default | Description |
|-----------|----------|---------|-------------|
| `participants` | Yes | - | Array of AI provider IDs (min: 2) |
| `topic` | Yes | - | Topic requiring consensus |
| `threshold` | No | 0.8 | Agreement level (0.0-1.0) |
| `maxRounds` | No | 5 | Maximum discussion rounds |
| `initiator` | No | - | CLI that started the consensus |
| `workspaceId` | No | current | Workspace context |

## Consensus Flow

```
Round 1: Initial Positions
  Each AI states their position and reasoning

Round 2-N: Discussion & Convergence
  AIs respond to each other
  Positions may shift based on arguments

Agreement Check (after each round):
  Calculate agreement score
  If score >= threshold → Consensus reached
  If maxRounds reached → Report final positions

Final Output:
  - Consensus decision (if reached)
  - Agreement score
  - Key points of agreement
  - Remaining disagreements (if any)
```

## Threshold Guidelines

| Threshold | Use Case |
|-----------|----------|
| 0.6 - 0.7 | Exploratory decisions, brainstorming |
| 0.75 - 0.85 | Most technical decisions |
| 0.9 - 1.0 | Critical/security decisions |

## When to Use

- **Architecture Decisions**: Need multiple AI agreement
- **Technology Choices**: Library/framework selection
- **Security Decisions**: Risk assessment consensus
- **Breaking Changes**: Impact evaluation
- **Production Deployments**: Release readiness

## Recommended AI Combinations

| Decision Type | Recommended Participants | Threshold |
|---------------|-------------------------|-----------|
| Architecture | claude-code, gemini, aider | 0.85 |
| Security | claude-code, gemini, codex | 0.9 |
| Refactoring | aider, claude-code, codex | 0.8 |
| Performance | ollama, gemini, aider | 0.75 |
| API Design | claude-code, codex, gemini | 0.8 |

## Response Format

```json
{
  "sessionId": "uuid",
  "initiator": "aider",
  "topic": "Database migration strategy",
  "participants": ["claude-code", "gemini", "codex"],
  "threshold": 0.8,
  "status": "consensus_reached",
  "finalScore": 0.87,
  "rounds": 3,
  "decision": {
    "summary": "Use blue-green deployment with feature flags",
    "keyPoints": [
      "Minimize downtime",
      "Enable rollback",
      "Gradual rollout"
    ],
    "agreedBy": ["claude-code", "gemini", "codex"]
  },
  "dissents": []
}
```

## Best Practices

1. **Minimum 2 Participants**: Consensus requires multiple views
2. **Include Claude Code for Critical**: Best for final judgment
3. **Reasonable Threshold**: 0.8 is usually appropriate
4. **Clear Decision Scope**: Define what needs agreement

---

**Version:** 2.0.0
**Updated:** 2026-01-07
**Change:** All AI CLIs can now initiate consensus mode
