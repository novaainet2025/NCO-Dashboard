# MANDATORY Plan Quality Rules (P0 - ABSOLUTE)

**Version:** 1.0.0
**Effective:** 2026-01-11
**Applies To:** All NCO AIs (claude-code, gemini, cursor-agent, aider, copilot, ollama, codex, opencode)

---

## Core Principle

**Every plan MUST achieve 95%+ completeness BEFORE execution begins.**

Plans are the blueprint for AI collaboration. Incomplete plans lead to:
- Wasted AI resources
- Miscommunication between AIs
- Failed task execution
- Rollback and re-work

---

## Completeness Scoring System

### Score Calculation (100 points total)

| Category | Weight | Fields |
|----------|--------|--------|
| **Core** | 40% | spec (>50 chars), workspace (not 'default'), status |
| **Content** | 30% | skills, aiPlan, taskPlan, artifacts, architecture (each >50 chars) |
| **Collaboration** | 20% | participants (>0), mode, discussionId |
| **Execution** | 10% | taskIds (>0), phases (>0) |

### Minimum Requirements for Execution

```
Score >= 95%  → ✅ Can execute
Score 80-94%  → ⚠️ Needs review, cannot execute
Score < 80%   → ❌ Rejected, must complete all fields
```

---

## Required Fields (MANDATORY)

### 1. Core Fields (40%)

| Field | Requirement | Example |
|-------|-------------|---------|
| `spec` | >50 chars, includes objectives, requirements, success criteria | See template below |
| `workspace` | Valid workspace from registry (NOT 'default') | `NCO-Dashboard` |
| `status` | Valid status enum | `pending`, `active`, `completed`, `approved`, `blocked` |

### 2. Content Fields (30%)

| Field | Requirement | Purpose |
|-------|-------------|---------|
| `skills` | >50 chars, list required technologies | AI can verify capability |
| `aiPlan` | >50 chars, AI distribution table | Who does what |
| `taskPlan` | >50 chars, prioritized task list | Execution order |
| `artifacts` | >50 chars, expected deliverables | Success verification |
| `architecture` | >50 chars, Mermaid diagram | Visual understanding |

### 3. Collaboration Fields (20%)

| Field | Requirement | Purpose |
|-------|-------------|---------|
| `collaboration.participants` | Array of AI names | Who is involved |
| `collaboration.mode` | `discussion`, `parallel`, or `consensus` | How to collaborate |
| `collaboration.discussionId` | Unique ID | Track conversation |

### 4. Execution Fields (10%)

| Field | Requirement | Purpose |
|-------|-------------|---------|
| `taskIds` | Array of task IDs | Link to Kanban |
| `phases` | Array of phase objects | Track progress |

---

## Plan Creation Protocol

### Step 1: When Creating a New Plan

```
1. Set title and workspace (NOT 'default')
2. Write comprehensive spec (>100 chars recommended)
3. Fill ALL content fields using templates below
4. Set collaboration metadata
5. Create initial phases (at least 3)
6. Verify completeness >= 95%
```

### Step 2: AI Auto-Fill Template

When an AI creates a plan, it MUST auto-generate missing fields:

```typescript
// AI must generate these if not provided
if (!plan.skills) {
  plan.skills = generateSkillsFromSpec(plan.spec);
}
if (!plan.aiPlan) {
  plan.aiPlan = generateAIPlanFromPhases(plan.phases);
}
if (!plan.taskPlan) {
  plan.taskPlan = generateTaskPlanFromPhases(plan.phases);
}
if (!plan.artifacts) {
  plan.artifacts = generateArtifactsFromSpec(plan.spec);
}
if (!plan.architecture) {
  plan.architecture = generateMermaidDiagram(plan.spec);
}
if (!plan.collaboration) {
  plan.collaboration = {
    mode: 'discussion',
    participants: ['claude-code', 'gemini', 'cursor-agent'],
    discussionId: `disc_${plan.id.slice(0, 8)}`
  };
}
```

---

## Field Templates

### spec Template

```markdown
## [Plan Title]

### Objectives
- Primary: [Main goal]
- Secondary: [Additional goals]

### Requirements
#### Functional Requirements
1. [FR-001] [Description]
2. [FR-002] [Description]

#### Non-Functional Requirements
- Performance: [Target metrics]
- Security: [Security requirements]

### Scope
- In Scope: [What's included]
- Out of Scope: [What's NOT included]

### Success Criteria
- [ ] Criterion 1
- [ ] Criterion 2
- [ ] All tests passing
```

### skills Template

```markdown
## Core Stack
- React 19 (hooks, context)
- TypeScript 5.x (strict mode)
- Vite 7 (build tooling)

## Required Technologies
- [Framework/Library 1]
- [Framework/Library 2]

## AI Integration
- NCO Engine (localhost:6200)
- WebSocket streaming (localhost:6201)
```

### aiPlan Template

```markdown
## AI Distribution

| Role | Provider | Tasks | Notes |
|------|----------|-------|-------|
| Lead | claude-code | Architecture, decisions | Primary |
| Implementation | gemini | Bulk tasks | High throughput |
| Review | cursor-agent | Code review | QA |

## Collaboration Mode
- **Mode**: discussion
- **Turns**: Sequential with context sharing

## Execution Phases
1. **Planning** (claude-code)
2. **Implementation** (gemini)
3. **Review** (cursor-agent)

## Fallback Strategy
- Primary: claude-code
- Fallback: opencode (75+ LLM rotation)
```

### taskPlan Template

```markdown
## Task Plan

### Phase 1: Setup
- [ ] P0: Analyze requirements (claude-code)
- [ ] P0: Design architecture (claude-code)
- [ ] P1: Setup environment (gemini)

### Phase 2: Implementation
- [ ] P0: Core functionality (gemini)
- [ ] P1: Unit tests (cursor-agent)

### Phase 3: Finalization
- [ ] P0: Integration testing (claude-code)
- [ ] P1: Documentation (gemini)

## Priority Legend
- P0: Critical path
- P1: Important
- P2: Nice to have
```

### artifacts Template

```markdown
## Expected Artifacts

### Code Deliverables
- [ ] Main implementation files
- [ ] TypeScript type definitions
- [ ] Unit tests (>80% coverage)

### Documentation
- [ ] Code comments
- [ ] API documentation

### Review Artifacts
- [ ] Code review completed
- [ ] TypeScript strict mode passing
- [ ] ESLint checks passing

### Deployment
- [ ] Build successful
- [ ] Tests passing
```

### architecture Template (Mermaid)

```markdown
\`\`\`mermaid
graph TD
    subgraph "System Architecture"
        A[Frontend] --> B[API Gateway]
        B --> C[NCO Engine]
        C --> D[AI Providers]
    end
\`\`\`
```

---

## CLI Commands

### Check Plan Completeness

```bash
# Check single plan
curl http://localhost:6260/api/plans/{id}/completeness

# Check all plans
curl http://localhost:6260/api/plans/analytics
```

### Auto-Enrich Plans

```bash
# Run enrichment script
npx tsx scripts/enrich-all-plans.ts
```

---

## Enforcement

### Pre-Execution Check

Before any plan execution, the system MUST:

```typescript
const completeness = calculateCompleteness(plan);
if (completeness.total < 95) {
  throw new Error(`Plan completeness ${completeness.total}% < 95%. Required fields: ${completeness.missing.join(', ')}`);
}
```

### Dashboard Visualization

Plans are displayed with:
- Circular progress indicator (0-100%)
- Grade badge (A/B/C/D/F)
- Field status chips (filled/empty)
- Quality warnings for incomplete plans

---

## Violations

| Violation | Consequence |
|-----------|-------------|
| Creating plan with <95% completeness | Warning, plan marked as draft |
| Executing plan with <95% completeness | Execution blocked |
| Ignoring quality warnings | Session flagged for review |

---

## Related Rules

- `.nco-rules/PLAN-BOARD-RULES.md` - Plan board usage
- `.nco-rules/KANBAN-BOARD-RULES.md` - Kanban integration
- `.nco-rules/MANDATORY-NCO-MASTER-RULES.md` - Master rules

---

**Last Updated:** 2026-01-11
**Author:** NCO AI Consensus (claude-code, gemini, cursor-agent)
