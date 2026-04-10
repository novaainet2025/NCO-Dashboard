# NCO Parallel - Multi-AI Parallel Execution

**Command:** `/nco-parallel`
**Available to:** ALL AI CLIs (Claude Code, Gemini, Codex, Ollama, Copilot, Cursor-Agent, Aider)
**Permission:** `canInitiateCollaboration: true` (All AIs have this permission)

---

## Description

Send the same prompt to multiple AI providers simultaneously and collect their responses in parallel. Any AI CLI can initiate this collaboration mode.

## Usage

### From Any CLI

```bash
# Syntax
/nco-parallel <ai1> <ai2> [ai3...] "<prompt>"

# Examples
/nco-parallel gemini claude-code "Review this code for security issues"
/nco-parallel codex aider ollama "Implement a rate limiter function"
/nco-parallel gemini-api cursor-agent "Analyze the error in src/App.tsx"
```

### Via API (All CLIs)

```bash
curl -X POST http://localhost:6260/api/chat/parallel \
  -H "Content-Type: application/json" \
  -d '{
    "providers": ["gemini", "claude-code", "aider"],
    "message": "Your prompt here",
    "initiator": "YOUR_CLI_ID",
    "workspaceId": "nco-dashboard"
  }'
```

**Important:** Set `initiator` to your CLI ID to track which AI started the collaboration.

## Available AI Providers

| Provider | ID | Best For |
|----------|----|----------|
| Claude Code | `claude-code` | Architecture, code review, complex analysis |
| Gemini | `gemini` | Coordination, summarization, discussion |
| Gemini API | `gemini-api` | Fast analysis, batch processing |
| Codex | `codex` | Code implementation, tests |
| Ollama | `ollama` | Fast validation, local processing |
| Copilot | `copilot` | Code completion, patterns |
| Cursor Agent | `cursor-agent` | IDE integration, context-aware edits |
| Aider | `aider` | Large-scale refactoring |

## Response Format

```json
{
  "sessionId": "uuid",
  "initiator": "gemini",
  "tasks": [
    { "ai": "claude-code", "taskId": "uuid", "status": "queued" },
    { "ai": "aider", "taskId": "uuid", "status": "queued" }
  ],
  "message": "Tasks submitted to all providers"
}
```

## When to Use

- **Code Review**: Get multiple perspectives on the same code
- **Problem Solving**: Compare different solutions
- **Validation**: Cross-check results from multiple AIs
- **Brainstorming**: Collect diverse ideas quickly

## Best Practices

1. **Select Complementary AIs**: Choose AIs with different strengths
2. **Be Specific**: Clear prompts get better parallel results
3. **Consider Rate Limits**: Don't overwhelm with too many providers
4. **Review All Responses**: Each AI may catch different issues

---

**Version:** 2.0.0
**Updated:** 2026-01-07
**Change:** All AI CLIs can now initiate parallel collaboration
