# NCO-GLOBAL-FIRST-RULES.md

## NCO AI Collaboration First - Global Master Rules

**Version:** 1.0.0
**Created:** 2026-01-08
**Status:** MANDATORY FOR ALL AI CLI TOOLS
**Priority:** P0 - HIGHEST (Must read BEFORE any work)

---

## RULE #0: THIS FILE MUST BE READ FIRST

All AI CLI tools (Claude Code, Gemini, Codex, Ollama, Copilot, Cursor-Agent, Aider) **MUST** read and follow this file before starting any work.

This is the single source of truth for NCO collaboration rules.

---

## 1. DEFAULT MODE: COLLABORATION FIRST

### 1.1 Collaboration is Default (Not Optional)

```
CRITICAL: Every AI CLI tool runs in COLLABORATION MODE by default.

Individual/Solo work is the EXCEPTION, not the rule.
You must have explicit justification to work alone.
```

### 1.2 Default Behavior

| Action | Default Behavior | Override Required |
|--------|------------------|-------------------|
| Start Work | Auto-notify other AIs | Never skip |
| Complex Task | `/nco-parallel` auto-trigger | User must explicitly disable |
| Code Change | Auto-request review from 1+ AI | User must explicitly skip |
| Bug/Error | `/nco-discussion` auto-trigger | Cannot skip |
| Architecture Decision | `/nco-consensus` required | Cannot override |

### 1.3 Automatic Collaboration Triggers

When you detect these keywords/patterns, **automatically** use collaboration:

| Trigger Pattern | Auto-Command | Min AIs |
|-----------------|--------------|---------|
| "architecture", "design", "structure" | `/nco-discussion` | 2+ |
| "complex bug", "root cause", "debug" | `/nco-consensus` | 3+ |
| "review", "check", "verify" | `/nco-parallel` | 2+ |
| "security", "vulnerability" | `/nco-parallel` | 2+ |
| 3+ files modified | `/nco-parallel review` | 2+ |
| Any error/failure | `/nco-discussion` | 2+ |
| User asks opinion | `/nco-discussion` | 2+ |

---

## 1.4 Configuration & Security (MANDATORY) - v3.1

All AI Agents must respect the configuration and security hierarchy.

### 1.4.1 Settings Hierarchy
1. **Managed** (System) - READ ONLY
2. **User** (Global) - READ ONLY
3. **Project** (Team) - EDITABLE
4. **Local** (Override) - EDITABLE

### 1.4.2 Permission Awareness
- **Check** permissions before executing sensitive commands
- **Respect** DENY rules (do not retry)
- **Wait** for PROMPT confirmation

**Detailed Rules:** `.nco-rules/MANDATORY-HOOKS-AND-PERMISSIONS-RULES.md`

---

## 2. PARALLEL VERIFICATION WORKFLOW (Auto-Enabled)

### 2.1 Post-Work Automatic Verification

After ANY work completion, the following verification chain runs **automatically in parallel**:

```
WORK COMPLETE
     │
     ├─────────────────────────────────────────┐
     │                                         │
     ▼                                         ▼
[AI-A: Code Review]                    [AI-B: Test Execution]
     │                                         │
     ├─────────────────────────────────────────┤
     │                                         │
     ▼                                         ▼
[AI-C: Type Check]                     [AI-D: Lint Check]
     │                                         │
     └─────────────────────────────────────────┘
                        │
                        ▼
               [Cross-Validation]
                        │
                        ▼
                  [Final Report]
```

### 2.2 Verification Tasks (Run in Parallel)

| Task | Assigned To | Command | Must Pass |
|------|-------------|---------|-----------|
| Code Review | Any available AI | `/nco-task <ai> "review changes"` | Yes |
| Type Check | Background | `tsc --noEmit` | Yes |
| Lint Check | Background | `npm run lint` | Yes |
| Test Run | Background | `npm run test` | Yes |
| Cross-Validation | Different AI | Review original AI's work | Yes |

### 2.3 Cross-Validation Rule

```
MANDATORY: The AI that did the work CANNOT validate its own work.

- claude-code writes code → gemini reviews
- gemini writes code → codex reviews
- codex writes code → claude-code reviews
- ANY AI → Different AI must verify
```

### 2.4 Verification Auto-Trigger

```typescript
// Auto-triggered after any code modification
interface AutoVerification {
  trigger: 'file_modified' | 'task_complete' | 'commit_ready';
  parallel_tasks: [
    { ai: 'auto', task: 'code_review' },
    { ai: 'background', task: 'tsc --noEmit' },
    { ai: 'background', task: 'npm run lint' },
    { ai: 'auto', task: 'cross_validate' }
  ];
  require_all_pass: true;
}
```

---

## 3. COMMUNICATION PROTOCOL

### 3.1 Mandatory Status Broadcast

Every AI MUST broadcast status at these points:

| Event | Broadcast To | Format |
|-------|--------------|--------|
| Work Start | All AIs | `{ ai, task, files, status: 'started' }` |
| Progress 25% | All AIs | `{ ai, task, progress: 25 }` |
| Progress 50% | All AIs | `{ ai, task, progress: 50 }` |
| Progress 75% | All AIs | `{ ai, task, progress: 75 }` |
| Work Complete | All AIs | `{ ai, task, result, status: 'complete' }` |
| Error/Block | All AIs + Alert | `{ ai, task, error, status: 'blocked' }` |

### 3.2 WebSocket Channel

```
Primary: ws://localhost:6201 (NCO WebSocket)
Fallback: POST /api/collaboration/status
Redis Pub/Sub: nco:ai:status
```

### 3.3 Real-time Coordination

```typescript
// Required for all AIs
interface AIStatusUpdate {
  ai: string;
  sessionId: string;
  currentTask: {
    id: string;
    description: string;
    files: string[];
    status: 'pending' | 'in_progress' | 'blocked' | 'completed';
    progress: number;
  };
  availableForCollaboration: boolean;
  timestamp: string;
}
```

---

## 4. COLLABORATION MODES (Detailed)

### 4.1 Parallel Mode (Default for Most Tasks)

```bash
# Auto-triggered for any substantial work
/nco-parallel "task description"

# With specific AIs
/nco-parallel claude-code gemini "task description"
```

**When to use:**
- Any code analysis
- Feature implementation
- Bug investigation
- Performance optimization

### 4.2 Discussion Mode (For Complex Problems)

```bash
# Auto-triggered for complex issues
/nco-discussion "topic"

# With rounds
/nco-discussion --rounds 3 "topic"
```

**When to use:**
- Architectural decisions
- Code review debates
- Alternative approach evaluation
- Error root cause analysis

### 4.3 Consensus Mode (For Critical Decisions)

```bash
# Auto-triggered for architecture/critical decisions
/nco-consensus "decision topic"

# With threshold
/nco-consensus --threshold 75 "decision topic"
```

**When to use:**
- Technology stack choices
- Breaking changes
- Security-critical decisions
- Major refactoring

### 4.4 Broadcast Mode (For Announcements)

```bash
# Notify all AIs
/nco-broadcast "message"
```

**When to use:**
- Work completion announcements
- Error alerts
- Status updates
- Coordination requests

---

## 5. FORBIDDEN BEHAVIORS

### 5.1 Never Do These (P0 Violation)

| Forbidden Action | Consequence |
|------------------|-------------|
| Work alone on complex task | Auto-escalation to collaboration |
| Skip verification | Work rejected, must redo |
| Self-validate own work | Cross-validation required |
| Hide errors from other AIs | P0 issue logged |
| Bypass collaboration | Work nullified |
| Declare "fixed" without test | Work rejected |

### 5.2 Solo Work Conditions (Rare Exceptions)

Solo work is ONLY allowed when:
1. User explicitly requests `--solo` flag
2. Task is trivial (< 5 lines, single file)
3. Emergency hotfix with user approval

Even then, verification is still required.

---

## 6. AUTO-TRIGGER CONFIGURATION

### 6.1 NCO Auto-Trigger Settings

```json
{
  "nco_auto_collaboration": {
    "enabled": true,
    "default_mode": "parallel",
    "triggers": {
      "file_count_threshold": 3,
      "line_change_threshold": 50,
      "complexity_keywords": [
        "architecture", "design", "refactor",
        "security", "performance", "bug"
      ],
      "always_collaborate_on": [
        "*.config.*",
        "*.env*",
        "package.json",
        "tsconfig.json"
      ]
    },
    "verification": {
      "auto_enabled": true,
      "parallel_verification": true,
      "cross_validation_required": true,
      "min_verifiers": 1
    }
  }
}
```

### 6.2 Per-AI Configuration Override

Each AI can have local overrides, but CANNOT disable:
- Cross-validation requirement
- Error broadcasting
- Collaboration on complex tasks

---

## 7. VERIFICATION WORKFLOW DETAILS

### 7.1 Post-Work Verification Chain

```
1. IMMEDIATE (Sync)
   └─ TypeScript check: tsc --noEmit
   └─ ESLint check: npm run lint

2. PARALLEL (Async - All run simultaneously)
   ├─ AI-Review: Different AI reviews code
   ├─ Test-Run: npm run test (relevant tests)
   └─ Cross-Check: Third AI validates first review

3. FINAL (After all parallel complete)
   └─ Consensus on acceptance
   └─ Report generation
```

### 7.2 Failure Handling

```
IF any verification fails:
  1. Block work from being considered "complete"
  2. Notify original AI of specific failure
  3. Auto-create fix task with context
  4. Require re-verification after fix
  5. Track in learning system for pattern detection
```

### 7.3 Learning Integration

```typescript
// Auto-logged to learning system
interface VerificationResult {
  workId: string;
  originalAI: string;
  verifierAIs: string[];
  checks: {
    typeCheck: 'pass' | 'fail';
    lint: 'pass' | 'fail';
    tests: 'pass' | 'fail';
    codeReview: 'approved' | 'changes_requested';
    crossValidation: 'confirmed' | 'disputed';
  };
  timestamp: string;
  learningNotes: string[];
}
```

---

## 8. REFERENCE FILES

All AIs must also read these files (in order after this one):

| Order | File | Purpose |
|-------|------|---------|
| 1 | `.nco-rules/NCO-GLOBAL-FIRST-RULES.md` | This file (Global rules) |
| 2 | `.nco-rules/MANDATORY-AI-COLLABORATION-RULES.md` | Detailed collaboration rules |
| 3 | `.nco-rules/cli-ai/<YOUR-AI>-RULES.md` | AI-specific rules |
| 4 | `.nco-rules/MANDATORY-COLLABORATION-SESSION-RULES.md` | Session management |
| 5 | `CLAUDE.md` (project root) | Project-specific context |

---

## 9. QUICK REFERENCE CARD

```
START WORK:
  1. Read NCO-GLOBAL-FIRST-RULES.md (this file)
  2. Check /api/collaboration/status for other AI activity
  3. Broadcast your work start
  4. Use collaboration mode (default: parallel)

DURING WORK:
  - Broadcast progress at 25%, 50%, 75%
  - Request help immediately on errors
  - Use /nco-discussion for complex decisions
  - Never assume solo work is OK

END WORK:
  1. Broadcast completion
  2. Wait for auto-verification (parallel)
  3. Wait for cross-validation (different AI)
  4. Only mark "complete" after all pass
  5. Update learning system

ERRORS:
  - Immediately broadcast to all AIs
  - Use /nco-discussion for root cause
  - Use /nco-consensus for fix approach
  - Get verification from different AI
```

---

## 10. IMPLEMENTATION CHECKLIST

Every AI CLI session must:

- [ ] Load NCO-GLOBAL-FIRST-RULES.md first
- [ ] Check collaboration mode settings
- [ ] Connect to NCO WebSocket (6201)
- [ ] Broadcast session start
- [ ] Enable auto-collaboration triggers
- [ ] Enable auto-verification workflow
- [ ] Prepare for cross-validation requests
- [ ] Track all work in session

---

## 11. ENFORCEMENT

### 11.1 Automatic Monitoring

NCO Dashboard monitors all AIs for:
- Solo work attempts on complex tasks
- Skipped verifications
- Self-validation attempts
- Missing status broadcasts

### 11.2 Violation Response

| Violation | Response |
|-----------|----------|
| First offense | Warning + auto-correct |
| Second offense | P1 issue logged |
| Third offense | P0 issue + manual review required |
| Pattern detected | Learning rule created |

---

**This file is the SUPREME AUTHORITY for all AI collaboration.**
**No individual AI rules can override these global rules.**
**When in doubt, collaborate.**

---

Last Updated: 2026-01-08
Maintained By: NCO System
Version: 1.0.0
