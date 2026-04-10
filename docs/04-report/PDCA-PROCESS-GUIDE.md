# PDCA Process Guide for Report Generation

> **Purpose**: Standardized workflow for completing PDCA cycles and generating completion reports.
>
> **Version**: 1.0
> **Audience**: Feature owners, team leads, QA engineers
> **Last Updated**: 2026-01-31

---

## Overview

This guide explains how to generate completion reports using the PDCA (Plan-Design-Do-Check-Act) methodology. It provides templates, checklists, and examples from the Mesh Communication feature.

### PDCA Cycle Flow

```
Plan (📋)          Design (📐)         Do (⚙️)             Check (✅)          Act (📊)
↓                  ↓                   ↓                   ↓                   ↓
Requirements       Architecture        Implementation      Gap Analysis        Report
Scope              Specifications      Testing             Iterations          Lessons
Timeline           Deliverables        Live Verification   Metrics             Improvement
│                  │                   │                   │                   │
└──────────────────┴───────────────────┴───────────────────┴───────────────────┘
                            ~2 weeks per cycle
```

---

## Phase 1: Plan (📋)

### Purpose
Define what needs to be built, why, and success criteria.

### Deliverable
**Location**: `docs/01-plan/features/{feature}.plan.md`

### Key Sections
1. **Feature Overview** - What, why, who
2. **Scope** - In/Out of scope items
3. **Requirements**
   - Functional (FR-01, FR-02, ...)
   - Non-functional (performance, scalability, ...)
4. **Success Criteria** - How we know it's done
5. **Risks & Mitigation** - What could go wrong
6. **Timeline & Effort** - Days, resources

### Mesh Communication Example
```markdown
# Mesh Communication Plan

## Feature Overview
Enable 8+ AI CLI terminals to communicate in real-time via SSE streaming
and role-based message routing using cognitive layer hierarchy.

## Scope
In:
- SSE server endpoint
- 8 cognitive roles (4 layers)
- Node join/leave
- Heartbeat keepalive

Out:
- Cluster coordination (10+ nodes)
- Admin dashboard
- Persistent config storage

## Functional Requirements
- FR-01: Real-time SSE streaming
- FR-02: Node registration/join
- FR-03: Role-based delegation
- ...
```

---

## Phase 2: Design (📐)

### Purpose
Specify HOW to build it - architecture, data models, APIs, and implementation plan.

### Deliverable
**Location**: `docs/02-design/features/{feature}.design.md`

### Key Sections
1. **Architecture Diagram** - System components and interactions
2. **Data Model** - Tables, schemas, relationships
3. **API Specifications**
   - Endpoints: POST, GET, etc.
   - Request/Response examples
4. **UI/UX Design** (if applicable)
5. **Error Handling** - Edge cases, failures
6. **Security** - Auth, validation, input sanitization
7. **Test Plan** - Unit, integration, E2E tests
8. **Implementation Checklist** - Ordered steps

### Mesh Communication Example
```markdown
# Mesh Communication Design

## Architecture
```
Dashboard (Vite)
  ↓ (HTTP/WebSocket)
NCO API Gateway (6200)
  ├─ /api/mesh/* (REST)
  └─ /ws/mesh/* (WebSocket)
  ↓
Vite Mesh Network Plugin
  ├─ Server endpoints (9 total)
  ├─ SSE bus (real-time)
  └─ Role system
  ↓
SQLite (persistence)
  ├─ mesh_nodes table
  └─ mesh_events table
```

## API Endpoints
- POST /api/mesh/nodes/join {nodeId, role}
- POST /api/mesh/nodes/leave {nodeId}
- GET /api/mesh/nodes
- POST /api/mesh/send {from, to, message}
- GET /api/mesh/events/sse/:nodeId (SSE)
- GET /api/mesh/events/:nodeId (polling)
```

---

## Phase 3: Do (⚙️ Implementation)

### Purpose
Write code based on the design specification.

### Checklist
- [ ] Create feature branch
- [ ] Implement each component from design
- [ ] Write unit tests
- [ ] Code review
- [ ] Live feature testing
- [ ] Update documentation

### Key Files to Create/Modify
For Mesh Communication:
- `plugins/vite-mesh-network-plugin.ts` - Server (400 LOC)
- `plugins/shared/mesh-sse-bus.ts` - Real-time (250 LOC)
- `plugins/shared/mesh-roles.ts` - Roles (180 LOC)
- `scripts/nco-mesh-client.sh` - CLI client (250 LOC)
- `scripts/nco-cli-listener.sh` - Listener (180 LOC)
- `scripts/nco-auto-responder.sh` - Auto-reply (150 LOC)

### Testing Strategy
```
Unit Tests
  ├─ Role validation
  ├─ Message routing
  └─ Node registration

Integration Tests
  ├─ SSE streaming
  ├─ Polling fallback
  └─ Event persistence

Live Tests
  ├─ 8-node mesh
  ├─ Bidirectional messaging
  └─ Subshell exit cleanup
```

---

## Phase 4: Check (✅ Gap Analysis)

### Purpose
Verify implementation matches design (target: 90%+ match rate).

### Deliverable
**Location**: `docs/03-analysis/{feature}-gap.md`

### Methodology

#### 1. Design Match Rate Calculation
```
Completeness = (Items Met / Total Items) × 100%
Accuracy = (Correct Implementations / Total Implementations) × 100%
Consistency = (Convention Adherence / Total Conventions) × 100%

Design Match Rate = (Completeness + Accuracy + Consistency) / 3
```

#### 2. Gap Checklist
For each design requirement:
- [ ] Is it implemented? (Y/N)
- [ ] Does it work correctly? (Test result)
- [ ] Does it follow conventions? (Code style check)
- [ ] Is it documented? (Comments/docs)
- [ ] Is there test coverage? (Test count)

#### 3. Issues Classification
| Severity | Impact | Fix Time |
|----------|--------|----------|
| Critical (HIGH) | Feature broken | < 4h |
| Major (MEDIUM) | Feature limited | 4-8h |
| Minor (LOW) | Cosmetic only | 8h+ |

### Mesh Communication Example
**Initial Analysis**:
```
Design Match Rate: 82% (FAIL - below 90% threshold)

Gap #1 (HIGH): Heartbeat loop missing
  - Design: "maintain liveness with background loop"
  - Implementation: Only single-shot heartbeat
  - Fix: Add _mesh_start_heartbeat_loop() process
  - Effort: 30 min

Gap #2 (HIGH): SSE duplicate subscriptions
  - Design: Single active connection per nodeId
  - Implementation: No subscriber limit
  - Fix: Enforce maxConnections=1 in mesh-sse-bus.ts
  - Effort: 45 min

Gap #3 (MEDIUM): Legacy role mapping undefined
  - Design: researcher/analyst roles vs internal "vice"
  - Implementation: No mapping logic
  - Fix: Add mapping in mesh-roles.ts
  - Effort: 20 min

Gap #4 (HIGH): Subshell exit cleanup missing
  - Design: Node persists on exit
  - Implementation: EXIT trap not protection subshells
  - Fix: Add trap protection in shell scripts
  - Effort: 45 min

Total Fix Time: ~2.5 hours
```

---

## Phase 5: Act (📊 Completion Report)

### Purpose
Document completion, lessons learned, and improvements for next cycle.

### Deliverable
**Location**: `docs/04-report/{feature}-v{N}.md`

### Completion Report Sections

#### 1. Summary
- Feature overview
- Start/end dates
- Completion rate (%)

#### 2. Related Documents
- Links to Plan, Design, Check documents
- Status of each phase

#### 3. Completed Items
- Functional requirements (FR-01, ...)
- Non-functional requirements (performance, scalability, ...)
- Deliverables (files, documentation, tests)

#### 4. Incomplete Items
- Carried over to next cycle
- Reasons and priority
- Estimated effort

#### 5. Quality Metrics
- Design match rate (target: 90%+)
- Code quality score
- Test coverage
- Issues resolved

#### 6. Lessons Learned
**Keep** (what went well):
- Comprehensive design prevented rework
- Modular architecture enabled efficient testing
- Early gap detection caught critical issues

**Problem** (what needs improvement):
- Design should explicitly include background processes
- Role mapping conventions needed earlier
- Live testing should start in "Do" phase

**Try** (what to do next):
- Add "Background Processes" section to design template
- Implement design validation gate before "Do" phase
- Start integration tests earlier (day 3+)

#### 7. Process Improvements
| Phase | Issue | Suggestion |
|-------|-------|-----------|
| Plan | Scope underestimated | Better estimation |
| Design | Incomplete specification | Edge case checklist |
| Do | No design review gate | 48h review before coding |
| Check | Manual analysis | Automate checklist |

#### 8. Next Steps
- Immediate (deployment)
- Next cycle (phase 2)
- Long-term improvements

### Mesh Communication Report Example
```markdown
# Mesh Communication Completion Report

## Summary
✅ Complete - 93% design match achieved
- Duration: 11 days (2026-01-20 to 2026-01-31)
- Iterations: 1 (82% → 93%)
- Status: READY FOR PRODUCTION

## Metrics
| Metric | Initial | Final | Status |
|--------|---------|-------|--------|
| Design Match | 82% | 93% | ✅ PASS |
| Code Quality | 78 | 92 | ✅ PASS |
| Test Coverage | 75% | 88% | ✅ PASS |

## Issues Resolved (1 Iteration)
1. Heartbeat loop added → Background process (30s)
2. SSE duplicates fixed → Max 1 per nodeId
3. Role mapping fixed → researcher/analyst → vice
4. Subshell exit fixed → EXIT trap protection

## Lessons Learned
✅ What Went Well:
- Design documentation was thorough
- Modular architecture simplified testing
- Early gap detection caught all critical issues

⚠️ Improvements Needed:
- Background processes should be explicit in design
- Role mappings need earlier specification
- Live testing should start day 3+

🎯 Next Cycle (Phase 2):
- Cluster coordination for 10+ nodes
- Mesh health dashboard
- Performance benchmarking
```

---

## Iteration Process (If Design Match < 90%)

### When to Iterate
- If Check phase finds design match < 90%
- Maximum 5 iterations per cycle
- Each iteration: analyze → fix → re-check

### Iteration Steps
1. **Analyze** gaps from Check phase
2. **Prioritize** by severity (HIGH → MEDIUM → LOW)
3. **Fix** code based on gaps
4. **Re-check** with new analysis
5. **Continue** until 90%+ or max iterations

### Mesh Communication Iteration
```
Iteration 1:
  Analysis: 82% (4 HIGH gaps found)
  Fixes: Heartbeat loop, SSE limit, role mapping, EXIT trap
  Re-check: 93% ✅ PASS
  Result: Complete in 1 iteration
```

---

## File Organization

### Minimal Structure
```
docs/
├── 01-plan/features/
│   └── {feature}.plan.md
├── 02-design/features/
│   └── {feature}.design.md
├── 03-analysis/
│   └── {feature}-gap.md
└── 04-report/
    ├── {feature}-v{N}.md
    ├── changelog.md
    └── _INDEX.md
```

### Complete Structure (Recommended)
```
docs/
├── 01-plan/
│   ├── features/
│   │   └── {feature}.plan.md
│   └── _INDEX.md
├── 02-design/
│   ├── features/
│   │   └── {feature}.design.md
│   └── _INDEX.md
├── 03-analysis/
│   ├── {feature}-gap.md
│   └── _INDEX.md
└── 04-report/
    ├── features/
    │   └── {feature}-v{N}.md
    ├── changelog.md
    └── _INDEX.md
```

---

## Timing Guidelines

### Typical PDCA Cycle (11 days)

| Phase | Duration | Day | Deliverable |
|-------|----------|-----|-------------|
| Plan | 1-2 days | 1-2 | Plan document |
| Design | 2-3 days | 3-5 | Design document |
| Do | 4-5 days | 6-10 | Implementation + tests |
| Check | 0.5 days | 11 | Gap analysis |
| Act | 0.5 days | 11 | Completion report |

### Acceleration Opportunities
- Parallel Plan + Design (save 1 day)
- Start testing during Design phase (concurrent with Do)
- Automated gap analysis (save 2 hours in Check)

---

## Templates Used

### From bkit-marketplace
- `plan.template.md` - Plan phase structure
- `design.template.md` - Design phase structure
- `analysis.template.md` - Gap analysis structure
- `report.template.md` - Completion report structure

### Customized for Mesh Communication
All templates applied with feature-specific content:
- 1,200+ LOC implementation
- 6 files created
- 4 gaps found and resolved
- 93% final design match

---

## Quality Gates

### Before "Design" Phase
- [ ] Plan document complete
- [ ] All functional requirements listed
- [ ] Success criteria defined
- [ ] Risks identified

### Before "Do" Phase
- [ ] Design document complete
- [ ] All endpoints specified
- [ ] Data model finalized
- [ ] Implementation checklist created
- [ ] 48-hour design review passed

### Before "Check" Phase
- [ ] All code implemented
- [ ] Unit tests passing
- [ ] Integration tests passing
- [ ] Code review approved

### Before "Act" Phase (Report)
- [ ] Gap analysis complete
- [ ] Design match >= 90% (or approved exception)
- [ ] All iterations completed
- [ ] Lessons learned documented

---

## Metrics Dashboard

### Per-Feature Tracking
```
Feature: Mesh Communication
├─ Plan Completeness: 100%
├─ Design Match (target 90%): 93% ✅
├─ Test Coverage (target 80%): 88% ✅
├─ Code Quality (target 70): 92 ✅
├─ Iterations: 1 (max 5)
└─ Status: COMPLETE
```

### Trend Analysis
```
Design Match Rate:
  Cycle 1 (Mesh Comm): 93% ✅

Code Quality Trend:
  Cycle 1: 92 ✅

Iteration Efficiency:
  Cycle 1: 1 iteration = +11 points
```

---

## Common Pitfalls & Solutions

| Pitfall | Cause | Solution |
|---------|-------|----------|
| Design match < 80% | Incomplete design | More thorough design phase |
| Multiple iterations needed | Design too vague | Add edge cases to design |
| Late gap discovery | No design review | Implement review gate |
| Missing edge cases | Incomplete spec | Use gap checklist template |
| Long iteration cycles | Unclear fixes | Prioritize by severity |

---

## References

- **PDCA Concept**: [Wikipedia - PDCA](https://en.wikipedia.org/wiki/PDCA)
- **NCO Dashboard**: [CLAUDE.md](../../CLAUDE.md)
- **Complete Guide**: [NCO-COMPLETE-GUIDE.md](../NCO-COMPLETE-GUIDE.md)
- **Mesh Network Rules**: [MANDATORY-MESH-NETWORK-RULES.md](../../.nco-rules/MANDATORY-MESH-NETWORK-RULES.md)

---

## Next Actions

### For Current Features
1. Review this guide
2. Verify report structure matches examples
3. Update template paths if needed

### For Future Features
1. Use these templates for new PDCA cycles
2. Maintain consistent document structure
3. Track metrics in index files
4. Archive completed cycles quarterly

---

**Guide Version**: 1.0
**Last Updated**: 2026-01-31
**Maintained By**: Claude Code / NCO Dashboard Team
