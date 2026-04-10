# MANDATORY Plan 100% Completeness Rules (P0 - ABSOLUTE)

**Version:** 2.0.0
**Effective:** 2026-01-16
**Applies To:** All NCO AIs, Dashboard, CLI, Discussion Sessions

---

## Core Principle (ABSOLUTE)

**Every plan MUST achieve 100% completeness. No exceptions.**

Plans with any missing or empty fields are REJECTED at creation time.

```
Score = 100%  → ✅ Accepted
Score < 100%  → ❌ REJECTED (Plan creation fails)
```

---

## Why 100%? (Rationale)

| Problem with Incomplete Plans | Impact |
|------------------------------|--------|
| Missing AI distribution | AIs don't know their roles |
| No task plan | Execution order unclear |
| Empty architecture | System design misunderstood |
| No artifacts list | Success criteria undefined |
| Missing collaboration | No discussion, no consensus |

**A plan is a contract.** Incomplete contracts cause disputes.

---

## Mandatory Fields (ALL Required)

### 1. Core Fields (40%) - ALL MUST BE FILLED

| Field | Requirement | Validation |
|-------|-------------|------------|
| `title` | 5-100 characters | `length >= 5 && length <= 100` |
| `workspace` | Valid workspace (NOT 'default') | `workspace !== 'default' && workspaceExists(workspace)` |
| `sessionId` | UUID format | `isValidUUID(sessionId)` |
| `spec` | >= 200 characters | `spec.length >= 200` |

### 2. Content Fields (30%) - ALL MUST BE FILLED

| Field | Minimum Length | Content Requirements |
|-------|---------------|---------------------|
| `skills` | >= 100 chars | List of technologies with versions |
| `aiPlan` | >= 150 chars | AI distribution table with roles |
| `taskPlan` | >= 200 chars | Prioritized task list with assignments |
| `artifacts` | >= 100 chars | Expected deliverables list |
| `architecture` | >= 100 chars | Mermaid diagram or text description |

### 3. Collaboration Fields (20%) - ALL MUST BE FILLED

| Field | Requirement | Validation |
|-------|-------------|------------|
| `collaboration.mode` | `discussion` or `parallel` or `consensus` | enum check |
| `collaboration.participants` | >= 2 AI providers | `participants.length >= 2` |
| `collaboration.discussionId` | Valid discussion ID | `discussionId.startsWith('disc_')` |

### 4. Execution Fields (10%) - ALL MUST BE FILLED

| Field | Requirement | Validation |
|-------|-------------|------------|
| `phases` | >= 3 phases | `phases.length >= 3` |
| `taskIds` | >= 1 linked task | `taskIds.length >= 1` |
| `assignedAIs` | >= 1 AI assigned | `assignedAIs.length >= 1` |

---

## Auto-Generation Rules (MANDATORY)

When creating a plan, AI MUST auto-generate any missing fields using templates:

### spec Template (REQUIRED)

```markdown
## [Plan Title]

### Objectives
- **Primary:** [Main goal - specific and measurable]
- **Secondary:** [Supporting goals]

### Requirements

#### Functional Requirements
1. [FR-001] [Detailed description]
2. [FR-002] [Detailed description]
3. [FR-003] [Detailed description]

#### Non-Functional Requirements
- **Performance:** [Specific metrics - e.g., < 200ms response time]
- **Security:** [Security requirements]
- **Scalability:** [Scale requirements]

### Scope
- **In Scope:** [Explicit inclusions]
- **Out of Scope:** [Explicit exclusions]

### Success Criteria
- [ ] Criterion 1 (measurable)
- [ ] Criterion 2 (measurable)
- [ ] All tests passing (>80% coverage)
- [ ] Code review approved
```

### skills Template (REQUIRED)

```markdown
## Core Stack
- React 19.x (hooks, context, suspense)
- TypeScript 5.9+ (strict mode)
- Vite 7.x (build tooling)
- Tailwind CSS 3.4+ (styling)

## Required Libraries
- TanStack Query (server state)
- Zustand (client state)
- Framer Motion (animations)

## AI Integration
- NCO Engine (localhost:6200)
- WebSocket streaming (localhost:6201)
- BullMQ (task queue)

## Testing
- Playwright (E2E)
- Vitest (unit tests)
```

### aiPlan Template (REQUIRED)

```markdown
## AI Distribution

| Role | Provider | Responsibility | Priority |
|------|----------|----------------|----------|
| Architect | claude-code | Design, architecture decisions | Primary |
| Implementer | gemini | Bulk implementation tasks | Secondary |
| Reviewer | cursor-agent | Code review, QA | Tertiary |
| Fallback | opencode | Super provider (75+ LLMs) | Backup |

## Collaboration Protocol
- **Mode:** discussion (real-time WebSocket)
- **Turn Order:** Architect → Implementer → Reviewer → Consensus
- **Escalation:** If blocked, escalate to claude-code

## Rate Limit Strategy
- gemini-api: 14-key rotation
- claude-code: Session-based, single concurrent
- opencode: Antigravity quota rotation
```

### taskPlan Template (REQUIRED)

```markdown
## Task Plan

### Phase 1: Analysis & Design
- [ ] **P0** Task-001: Analyze requirements (claude-code)
- [ ] **P0** Task-002: Design architecture (claude-code)
- [ ] **P1** Task-003: Create technical spec (gemini)

### Phase 2: Implementation
- [ ] **P0** Task-004: Implement core functionality (gemini)
- [ ] **P0** Task-005: Implement API endpoints (gemini)
- [ ] **P1** Task-006: Add error handling (cursor-agent)

### Phase 3: Testing & Review
- [ ] **P0** Task-007: Write unit tests (cursor-agent)
- [ ] **P0** Task-008: Code review (claude-code)
- [ ] **P1** Task-009: Integration testing (gemini)

### Phase 4: Finalization
- [ ] **P0** Task-010: Final verification (claude-code)
- [ ] **P1** Task-011: Documentation (gemini)

## Priority Legend
- **P0:** Critical path - must complete
- **P1:** Important - should complete
- **P2:** Nice to have - if time permits
```

### artifacts Template (REQUIRED)

```markdown
## Expected Artifacts

### Code Deliverables
- [ ] Main implementation files (src/...)
- [ ] TypeScript type definitions
- [ ] Unit tests (>80% coverage)
- [ ] E2E tests (critical paths)

### Documentation
- [ ] Inline code comments
- [ ] API documentation (if applicable)
- [ ] Usage examples

### Review Artifacts
- [ ] Code review completed
- [ ] TypeScript strict mode passing
- [ ] ESLint checks passing
- [ ] Build successful

### Deployment
- [ ] Production build verified
- [ ] All tests passing
- [ ] No console errors
```

### architecture Template (REQUIRED)

```markdown
## System Architecture

\`\`\`mermaid
graph TD
    subgraph "Frontend (Dashboard)"
        A[React App] --> B[Plan Page]
        B --> C[Plan Editor]
        B --> D[Plan List]
    end

    subgraph "Backend (NCO Engine)"
        E[API Gateway :6200] --> F[BullMQ Worker]
        F --> G[AI Providers]
    end

    subgraph "Storage"
        H[(SQLite)]
        I[(Redis)]
    end

    A --> E
    F --> H
    F --> I
\`\`\`

### Component Interactions
1. User creates plan in Dashboard
2. Plan saved to SQLite via Vite plugin
3. Linked tasks dispatched to BullMQ
4. AI workers process tasks
5. Results streamed via WebSocket
```

---

## Validation Algorithm

```typescript
interface PlanValidationResult {
  valid: boolean;
  score: number;
  errors: string[];
  missing: string[];
}

function validatePlan(plan: PlanItem): PlanValidationResult {
  const errors: string[] = [];
  const missing: string[] = [];

  // Core Fields (ALL required)
  if (!plan.title || plan.title.length < 5) {
    errors.push('Title must be at least 5 characters');
    missing.push('title');
  }
  if (!plan.workspace || plan.workspace === 'default') {
    errors.push('Workspace must be set (not "default")');
    missing.push('workspace');
  }
  if (!plan.sessionId) {
    errors.push('Session ID is required');
    missing.push('sessionId');
  }
  if (!plan.spec || plan.spec.length < 200) {
    errors.push('Spec must be at least 200 characters');
    missing.push('spec');
  }

  // Content Fields (ALL required)
  if (!plan.skills || plan.skills.length < 100) {
    errors.push('Skills must be at least 100 characters');
    missing.push('skills');
  }
  if (!plan.aiPlan || plan.aiPlan.length < 150) {
    errors.push('AI Plan must be at least 150 characters');
    missing.push('aiPlan');
  }
  if (!plan.taskPlan || plan.taskPlan.length < 200) {
    errors.push('Task Plan must be at least 200 characters');
    missing.push('taskPlan');
  }
  if (!plan.artifacts || plan.artifacts.length < 100) {
    errors.push('Artifacts must be at least 100 characters');
    missing.push('artifacts');
  }
  if (!plan.architecture || plan.architecture.length < 100) {
    errors.push('Architecture must be at least 100 characters');
    missing.push('architecture');
  }

  // Collaboration Fields (ALL required)
  if (!plan.collaboration?.mode) {
    errors.push('Collaboration mode is required');
    missing.push('collaboration.mode');
  }
  if (!plan.collaboration?.participants || plan.collaboration.participants.length < 2) {
    errors.push('At least 2 AI participants required');
    missing.push('collaboration.participants');
  }
  if (!plan.collaboration?.discussionId) {
    errors.push('Discussion ID is required (start a discussion first)');
    missing.push('collaboration.discussionId');
  }

  // Execution Fields (ALL required)
  if (!plan.phases || plan.phases.length < 3) {
    errors.push('At least 3 phases required');
    missing.push('phases');
  }
  if (!plan.taskIds || plan.taskIds.length < 1) {
    errors.push('At least 1 linked task required');
    missing.push('taskIds');
  }
  if (!plan.assignedAIs || plan.assignedAIs.length < 1) {
    errors.push('At least 1 assigned AI required');
    missing.push('assignedAIs');
  }

  const score = errors.length === 0 ? 100 : Math.max(0, 100 - (errors.length * 7));

  return {
    valid: errors.length === 0,
    score,
    errors,
    missing,
  };
}
```

---

## API Enforcement

### POST /api/plans (Create Plan)

```typescript
// Server-side validation (vite-plan-plugin.ts)
app.post('/api/plans', async (req, res) => {
  const plan = req.body;

  // Auto-enrich missing fields
  const enrichedPlan = await autoEnrichPlan(plan);

  // Validate 100% completeness
  const validation = validatePlan(enrichedPlan);

  if (!validation.valid) {
    return res.status(400).json({
      error: 'Plan validation failed',
      message: `Plan must be 100% complete. Missing: ${validation.missing.join(', ')}`,
      errors: validation.errors,
      score: validation.score,
    });
  }

  // Save plan
  await savePlan(enrichedPlan);
  res.json({ success: true, plan: enrichedPlan });
});
```

### Auto-Enrichment Function

```typescript
async function autoEnrichPlan(plan: Partial<PlanItem>): Promise<PlanItem> {
  const enriched = { ...plan };

  // Generate sessionId if missing
  if (!enriched.sessionId) {
    enriched.sessionId = `sess_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
  }

  // Generate spec from title if minimal
  if (!enriched.spec || enriched.spec.length < 200) {
    enriched.spec = generateSpecFromTitle(enriched.title || 'Untitled Plan');
  }

  // Generate skills from spec
  if (!enriched.skills || enriched.skills.length < 100) {
    enriched.skills = generateSkillsTemplate();
  }

  // Generate aiPlan
  if (!enriched.aiPlan || enriched.aiPlan.length < 150) {
    enriched.aiPlan = generateAIPlanTemplate();
  }

  // Generate taskPlan from spec
  if (!enriched.taskPlan || enriched.taskPlan.length < 200) {
    enriched.taskPlan = generateTaskPlanFromSpec(enriched.spec);
  }

  // Generate artifacts
  if (!enriched.artifacts || enriched.artifacts.length < 100) {
    enriched.artifacts = generateArtifactsTemplate();
  }

  // Generate architecture
  if (!enriched.architecture || enriched.architecture.length < 100) {
    enriched.architecture = generateArchitectureTemplate();
  }

  // Set collaboration defaults
  if (!enriched.collaboration) {
    enriched.collaboration = {
      mode: 'discussion',
      participants: ['claude-code', 'gemini', 'cursor-agent'],
      discussionId: `disc_${enriched.sessionId?.slice(0, 8) || Date.now()}`,
    };
  }

  // Generate phases if missing
  if (!enriched.phases || enriched.phases.length < 3) {
    enriched.phases = generateDefaultPhases();
  }

  // Set assigned AIs from participants
  if (!enriched.assignedAIs) {
    enriched.assignedAIs = enriched.collaboration.participants;
  }

  return enriched as PlanItem;
}
```

---

## CLI Usage

### Creating a 100% Complete Plan

```bash
# Via NCO CLI
nco plan create \
  --title "Implement Feature X" \
  --workspace "NCO-Dashboard" \
  --spec "$(cat plan-spec.md)" \
  --skills "$(cat skills.md)" \
  --ai-plan "$(cat ai-plan.md)" \
  --task-plan "$(cat task-plan.md)" \
  --artifacts "$(cat artifacts.md)" \
  --architecture "$(cat arch.md)" \
  --mode "discussion" \
  --participants "claude-code,gemini,cursor-agent"

# Via curl
curl -X POST http://localhost:6260/api/plans \
  -H "Content-Type: application/json" \
  -d @complete-plan.json
```

### Validating a Plan

```bash
# Check completeness
curl http://localhost:6260/api/plans/{id}/completeness

# Response
{
  "valid": true,
  "score": 100,
  "errors": [],
  "canExecute": true
}
```

---

## Dashboard Integration

### Plan Editor UI

The Plan Editor MUST:

1. **Show real-time completeness score** as user types
2. **Highlight empty fields** in red
3. **Block save button** if score < 100%
4. **Auto-suggest** content for empty fields
5. **Show validation errors** inline

### Visual Indicators

| Score | Color | Icon | Status |
|-------|-------|------|--------|
| 100% | Green | ✅ | Ready |
| 80-99% | Yellow | ⚠️ | Almost complete |
| 60-79% | Orange | 🔶 | Needs work |
| < 60% | Red | ❌ | Incomplete |

---

## Violations & Enforcement

| Violation | Action |
|-----------|--------|
| Creating plan < 100% | API returns 400 error |
| Saving incomplete plan | UI blocks save |
| Executing incomplete plan | Execution blocked |
| Bypassing validation | Session flagged |

---

## Migration

For existing plans with < 100% completeness:

```bash
# Run enrichment script
npx tsx scripts/enrich-all-plans.ts

# Verify all plans
curl http://localhost:6260/api/plans/validate-all
```

---

## Related Files

- `/mnt/d/NCO-Dashboard/src/lib/plan-completeness.ts` - Scoring logic
- `/mnt/d/NCO-Dashboard/plugins/vite-plan-plugin.ts` - API endpoints
- `/mnt/d/NCO-Dashboard/src/stores/plan-store.ts` - Plan state
- `/mnt/d/NCO-Dashboard/src/lib/plan-templates.ts` - Templates

---

**Last Updated:** 2026-01-16
**Author:** claude-code
**Enforcement:** IMMEDIATE
