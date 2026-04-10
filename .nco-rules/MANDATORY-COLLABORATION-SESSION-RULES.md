# MANDATORY: Collaboration Session Management Rules

> **Status**: MANDATORY - MUST FOLLOW
> **Version**: 1.0.0
> **Created**: 2025-12-19
> **Applies to**: ALL AI CLIs (Claude, Gemini, Codex, Ollama, Copilot, Cursor)

---

## CRITICAL RULE: Session Lifecycle Management

**All AIs MUST complete collaboration sessions when work is finished.**

This rule is **ABSOLUTE** and **NON-NEGOTIABLE**.

---

## Rule 1: Session Creation

When starting a collaborative task:

```bash
# REQUIRED: Create a new session
POST /api/collaboration/sessions
{
  "title": "작업 제목",
  "description": "작업 설명",
  "participants": ["ai-1", "ai-2"]
}
```

**MUST**:
- Create a session for any multi-AI collaboration
- Include all participating AIs in `participants`
- Use descriptive `title` and `description`

---

## Rule 2: Session Completion (CRITICAL)

When work is finished, **IMMEDIATELY** complete the session:

```bash
# REQUIRED: Complete the session
POST /api/collaboration/sessions/{session_id}/complete
```

**VIOLATIONS**:
- Leaving sessions in `active` status when work is done = **RULE VIOLATION**
- Forgetting to complete sessions = **RULE VIOLATION**
- Creating new sessions without completing previous ones = **RULE VIOLATION**

---

## Rule 3: Completion Triggers

A session **MUST** be completed when:

| Trigger | Action Required |
|---------|-----------------|
| Task completed successfully | `POST /sessions/{id}/complete` |
| Task failed permanently | `PUT /sessions/{id}` with `status: "failed"` |
| User requests to stop | `POST /sessions/{id}/complete` |
| Collaboration ends | `POST /sessions/{id}/complete` |
| Session idle > 30 minutes | `POST /sessions/{id}/complete` |

---

## Rule 4: Session Status Values

| Status | Meaning | When to Use |
|--------|---------|-------------|
| `active` | Work in progress | Only while actively working |
| `completed` | Work finished successfully | **DEFAULT end state** |
| `failed` | Work failed permanently | Only on unrecoverable failure |
| `paused` | Temporarily stopped | Rarely used, prefer completing |

---

## Rule 5: Pre-Completion Checklist

Before completing a session, verify:

- [ ] All delegations resolved (accepted/rejected/completed)
- [ ] All messages delivered
- [ ] Final status/summary communicated to user
- [ ] Session metadata updated (task_count, message_count, progress)

---

## API Reference

### Complete a Session
```bash
POST /api/collaboration/sessions/{session_id}/complete
Content-Type: application/json

# Response
{
  "success": true,
  "session": {
    "id": "session-xxx",
    "status": "completed",
    "metadata": { "progress": 100 }
  },
  "summary": {
    "duration_ms": 12345,
    "total_messages": 5,
    "total_delegations": 3
  }
}
```

### Update Session Status
```bash
PUT /api/collaboration/sessions/{session_id}
Content-Type: application/json
{
  "status": "completed"  // or "failed", "paused"
}
```

### Delete Session (if created by mistake)
```bash
DELETE /api/collaboration/sessions/{session_id}
```

---

## Enforcement

### Monitoring
- Active sessions older than 1 hour will be flagged
- Sessions without completion will be reported in daily audit

### Consequences
- Repeated violations will trigger automatic session cleanup
- AI providers with high violation rates may be rate-limited

---

## Examples

### Good Practice
```
1. Create session: "API 리팩토링 협업"
2. Collaborate with other AIs
3. Complete delegations
4. ✅ POST /sessions/{id}/complete
5. Report results to user
```

### Bad Practice (VIOLATION)
```
1. Create session: "API 리팩토링 협업"
2. Collaborate with other AIs
3. Complete delegations
4. ❌ Forget to complete session
5. Session stays "active" forever
```

---

## Quick Reference Card

```
┌─────────────────────────────────────────────────────────┐
│  COLLABORATION SESSION RULES - QUICK REFERENCE          │
├─────────────────────────────────────────────────────────┤
│                                                         │
│  ✅ DO:                                                 │
│     • Complete sessions when work is done               │
│     • Use POST /sessions/{id}/complete                  │
│     • Update metadata before completing                 │
│                                                         │
│  ❌ DON'T:                                              │
│     • Leave sessions in "active" status                 │
│     • Forget to complete sessions                       │
│     • Create sessions without completing them           │
│                                                         │
│  📌 REMEMBER:                                           │
│     Every session MUST end with a completion call!      │
│                                                         │
└─────────────────────────────────────────────────────────┘
```

---

## Contact

For questions about this rule:
- Check: `.nco-workspace/docs/cli-ai/COLLABORATION-GUIDE.md`
- API Reference: `http://localhost:6260/api/collaboration/*`

---

**This rule is MANDATORY. Compliance is required from all AI CLIs.**
