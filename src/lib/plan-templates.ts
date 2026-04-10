/**
 * Plan Templates v2.0
 *
 * Comprehensive planning templates for:
 * - TDD (Test-Driven Development)
 * - PRD (Product Requirements Document)
 * - MVP (Minimum Viable Product)
 * - Architecture Design
 * - Feature Development
 * - Bug Fixes
 * - Refactoring
 *
 * Each template includes:
 * - spec: Objectives, requirements, scope, acceptance criteria
 * - skills: Technology stack template
 * - aiPlan: AI distribution table
 * - taskPlan: Task breakdown with priorities
 * - artifacts: Expected deliverables
 * - architecture: Mermaid diagram templates
 */

export type PlanCategory =
  | 'feature'
  | 'bugfix'
  | 'refactor'
  | 'docs'
  | 'tdd'
  | 'prd'
  | 'mvp'
  | 'architecture'
  | 'workflow'
  | 'custom';

export interface PlanTemplate {
  id: string;
  name: string;
  description: string;
  category: PlanCategory;
  fields: Partial<PlanFieldTemplates>;
  phases?: PlanPhaseTemplate[];
  recommendedAIs?: string[];
}

export interface PlanFieldTemplates {
  spec: string;
  skills: string;
  aiPlan: string;
  taskPlan: string;
  artifacts: string;
  architecture: string;
}

export interface PlanPhaseTemplate {
  name: string;
  description: string;
  tasks: string[];
  estimatedDuration?: string;
}

// ============ SPEC TEMPLATES ============

export const SPEC_TEMPLATE_FEATURE = `## Objectives
- Primary objective: [Describe the main goal]
- Secondary objectives:
  - [List additional goals]

## Requirements

### Functional Requirements
1. [FR-001] [Requirement description]
2. [FR-002] [Requirement description]

### Non-Functional Requirements
- Performance: [Target metrics, e.g., < 200ms response time]
- Security: [Security requirements]
- Accessibility: [A11y requirements]

## Scope

### In Scope
- [List what's included]

### Out of Scope
- [List what's NOT included]

## Acceptance Criteria
- [ ] Criterion 1: [Specific, measurable outcome]
- [ ] Criterion 2: [Specific, measurable outcome]
- [ ] Criterion 3: [Specific, measurable outcome]

## Dependencies
- [List external dependencies]

## Risks
- [Identify potential risks and mitigation strategies]
`;

export const SPEC_TEMPLATE_BUGFIX = `## Problem Statement
[Describe the bug clearly]

## Expected Behavior
[What should happen]

## Actual Behavior
[What currently happens]

## Reproduction Steps
1. Step 1
2. Step 2
3. Step 3

## Root Cause Analysis
[Initial hypothesis about the cause]

## Acceptance Criteria
- [ ] Bug no longer reproducible
- [ ] No regression in related features
- [ ] Tests added to prevent recurrence

## Affected Areas
- [List affected components/files]
`;

export const SPEC_TEMPLATE_REFACTOR = `## Refactoring Goals
- [Primary improvement goal]
- [Secondary goals]

## Current State
[Describe the current implementation]

## Target State
[Describe the desired implementation]

## Approach
- [ ] Phase 1: [Initial changes]
- [ ] Phase 2: [Follow-up changes]
- [ ] Phase 3: [Cleanup]

## Metrics
- Before: [Current metrics]
- After: [Target metrics]

## Acceptance Criteria
- [ ] All existing tests pass
- [ ] No functionality regression
- [ ] Performance improvement verified
- [ ] Code coverage maintained or improved
`;

// ============ AI PLAN TEMPLATES ============

export const AI_PLAN_TEMPLATE_DISCUSSION = `## AI Distribution

| Role | Provider | Tasks | Notes |
|------|----------|-------|-------|
| Lead | claude-code | Architecture, core logic, complex decisions | Primary decision maker |
| Support | gemini | Implementation, parallel tasks | High throughput |
| Review | cursor-agent | Code review, testing | Quality assurance |

## Collaboration Mode
- **Mode**: Discussion (real-time WebSocket)
- **Turns**: Sequential with context sharing
- **Decision Making**: Lead AI with consensus on critical changes

## Execution Phases
1. **Planning** (claude-code): Define architecture and approach
2. **Implementation** (gemini + aider): Parallel task execution
3. **Review** (cursor-agent): Quality checks and testing
4. **Finalization** (claude-code): Integration and approval

## Fallback Strategy
- Primary: claude-code
- Fallback: opencode (75+ LLM rotation)
`;

export const AI_PLAN_TEMPLATE_PARALLEL = `## AI Distribution (Parallel Mode)

| Provider | Tasks | Priority |
|----------|-------|----------|
| gemini | Task A, Task B | P0 |
| aider | Task C, Task D | P1 |
| cursor-agent | Code review | P2 |

## Parallel Execution
- All AIs execute simultaneously
- No blocking dependencies between tasks
- Results aggregated after completion

## Merge Strategy
- Conflict resolution: claude-code as arbitrator
- Code merge: git-based with AI review
`;

export const AI_PLAN_TEMPLATE_CONSENSUS = `## AI Distribution (Consensus Mode)

| Provider | Role | Weight |
|----------|------|--------|
| claude-code | Proposer | 1.5x |
| gemini | Reviewer | 1.0x |
| cursor-agent | Reviewer | 1.0x |
| aider | Reviewer | 1.0x |

## Consensus Rules
- Minimum agreement: 70%
- Veto threshold: 2 AIs against
- Tie-breaker: claude-code

## Topics for Consensus
1. Architecture decisions
2. Technology choices
3. Implementation approach
`;

// ============ TASK PLAN TEMPLATES ============

export const TASK_PLAN_TEMPLATE = `## Task Plan

### Phase 1: Setup (Sequential)
- [ ] P0: Analyze requirements and existing code (claude-code)
- [ ] P0: Design component architecture (claude-code)
- [ ] P1: Set up test environment (cursor-agent)

### Phase 2: Implementation (Parallel)
- [ ] P0: Implement core functionality (gemini)
- [ ] P0: Implement secondary features (aider)
- [ ] P1: Write unit tests (cursor-agent)
- [ ] P2: Update documentation (gemini)

### Phase 3: Integration (Sequential)
- [ ] P0: Integration testing (claude-code)
- [ ] P1: Performance optimization (gemini)
- [ ] P1: Final code review (cursor-agent)

### Phase 4: Finalization
- [ ] P0: Deploy to staging (claude-code)
- [ ] P1: Create PR and documentation (gemini)
- [ ] P2: Update changelog (aider)

## Priority Legend
- P0: Critical path, must complete first
- P1: Important, can start after P0
- P2: Nice to have, can be deferred
`;

// ============ ARTIFACTS TEMPLATE ============

export const ARTIFACTS_TEMPLATE = `## Expected Artifacts

### Code Deliverables
- [ ] Main implementation files
- [ ] Unit tests (>80% coverage)
- [ ] Integration tests
- [ ] Type definitions

### Documentation
- [ ] Code comments for complex logic
- [ ] API documentation (if applicable)
- [ ] README updates

### Review Artifacts
- [ ] Code review checklist completed
- [ ] Security review (if applicable)
- [ ] Performance benchmarks

### Deployment
- [ ] PR created and approved
- [ ] CI/CD pipeline green
- [ ] Changelog entry
`;

// ============ ARCHITECTURE TEMPLATES ============

export const ARCHITECTURE_TEMPLATE_COMPONENT = `\`\`\`mermaid
graph TD
    subgraph "Component Architecture"
        A[Main Component] --> B[Child Component A]
        A --> C[Child Component B]
        B --> D[Hook: useDataFetch]
        C --> E[Hook: useLocalState]
        D --> F[(API)]
        E --> G[LocalStorage]
    end

    subgraph "State Flow"
        H[Context Provider] --> A
        H --> I[Global State]
    end
\`\`\`
`;

export const ARCHITECTURE_TEMPLATE_FLOW = `\`\`\`mermaid
sequenceDiagram
    participant U as User
    participant C as Component
    participant H as Hook
    participant A as API
    participant S as Store

    U->>C: User Action
    C->>H: Trigger Hook
    H->>A: API Request
    A-->>H: Response
    H->>S: Update Store
    S-->>C: Re-render
    C-->>U: Updated UI
\`\`\`
`;

export const ARCHITECTURE_TEMPLATE_STATE = `\`\`\`mermaid
stateDiagram-v2
    [*] --> Idle
    Idle --> Loading: Start Action
    Loading --> Success: Data Received
    Loading --> Error: Request Failed
    Success --> Idle: Reset
    Error --> Idle: Retry
    Error --> [*]: Fatal Error
\`\`\`
`;

// ============ SKILLS TEMPLATE ============

export const SKILLS_TEMPLATE = `## Required Skills & Technologies

### Core Stack
- React 19 (hooks, context, suspense)
- TypeScript 5.x (strict mode)
- Vite 7 (build tooling)

### UI/UX
- Tailwind CSS 3.4
- Framer Motion (animations)
- Lucide React (icons)

### State Management
- TanStack Query (server state)
- Zustand (local state)
- React Context (global state)

### Testing
- Playwright (E2E)
- Vitest (unit tests)

### AI Integration
- NCO Engine (localhost:6200)
- WebSocket streaming (localhost:6201)

### Additional
- [Add project-specific technologies]
`;

// ============ COMPLETE TEMPLATES ============

// ============ TDD TEMPLATE ============

export const SPEC_TEMPLATE_TDD = `## TDD Objectives
- Primary Goal: [Feature/Fix to implement using TDD]
- Quality Target: 90%+ code coverage

## Test Strategy

### Unit Tests
- [ ] Core logic tests
- [ ] Edge case tests
- [ ] Error handling tests

### Integration Tests
- [ ] Component interaction tests
- [ ] API integration tests

### E2E Tests (if applicable)
- [ ] Critical user flow tests

## Acceptance Criteria
- [ ] All tests written before implementation
- [ ] All tests initially fail (Red phase verified)
- [ ] Implementation passes all tests (Green phase)
- [ ] Code refactored without breaking tests (Refactor phase)
- [ ] Coverage >= 90%
`;

export const TASK_PLAN_TEMPLATE_TDD = `## TDD Task Plan

### Phase 1: Red Phase (Write Failing Tests)
- [ ] P0: Analyze requirements (claude-code)
- [ ] P0: Design test cases and scenarios (claude-code)
- [ ] P0: Write unit tests that fail (cursor-agent)
- [ ] P0: Write integration tests that fail (cursor-agent)
- [ ] P1: Verify all tests fail as expected (cursor-agent)

### Phase 2: Green Phase (Make Tests Pass)
- [ ] P0: Implement minimum code to pass first test (gemini)
- [ ] P0: Iterate until all tests pass (gemini)
- [ ] P0: Verify test suite is green (cursor-agent)

### Phase 3: Refactor Phase (Improve Code Quality)
- [ ] P1: Identify code smells (claude-code)
- [ ] P1: Refactor while keeping tests green (aider)
- [ ] P0: Verify tests still pass after refactoring (cursor-agent)
- [ ] P1: Check coverage >= 90% (cursor-agent)

### Phase 4: Documentation
- [ ] P2: Update code comments (gemini)
- [ ] P2: Update API documentation (gemini)
`;

// ============ PRD TEMPLATE ============

export const SPEC_TEMPLATE_PRD = `## Product Overview
**Product Name:** [Name]
**Version:** [Version]
**Target Release:** [Date]

## Problem Statement
[Describe the problem this product solves]

## Goals & Objectives
1. [Primary Goal]
2. [Secondary Goal]
3. [Tertiary Goal]

## Target Users
### Primary Persona
- **Role:** [User role]
- **Needs:** [Key needs]
- **Pain Points:** [Current frustrations]

### Secondary Persona
- **Role:** [User role]
- **Needs:** [Key needs]

## User Stories

### Epic 1: [Epic Name]
- US-001: As a [user], I want to [action] so that [benefit]
- US-002: As a [user], I want to [action] so that [benefit]

### Epic 2: [Epic Name]
- US-003: As a [user], I want to [action] so that [benefit]

## Functional Requirements

### Core Features (P0)
| ID | Feature | Description | Acceptance Criteria |
|----|---------|-------------|---------------------|
| FR-001 | [Feature] | [Description] | [Criteria] |
| FR-002 | [Feature] | [Description] | [Criteria] |

### Secondary Features (P1)
| ID | Feature | Description | Acceptance Criteria |
|----|---------|-------------|---------------------|
| FR-003 | [Feature] | [Description] | [Criteria] |

## Non-Functional Requirements
- **Performance:** [Target metrics]
- **Security:** [Requirements]
- **Accessibility:** [WCAG level]
- **Scalability:** [Growth expectations]

## Scope

### In Scope
- [Item 1]
- [Item 2]

### Out of Scope
- [Item 1]
- [Item 2]

## Success Metrics
| Metric | Target | Measurement Method |
|--------|--------|-------------------|
| [Metric] | [Target] | [Method] |

## Timeline
| Milestone | Date | Deliverables |
|-----------|------|--------------|
| MVP | [Date] | [Deliverables] |
| Beta | [Date] | [Deliverables] |
| GA | [Date] | [Deliverables] |

## Risks & Mitigations
| Risk | Impact | Probability | Mitigation |
|------|--------|-------------|------------|
| [Risk] | High/Med/Low | High/Med/Low | [Strategy] |
`;

export const TASK_PLAN_TEMPLATE_PRD = `## PRD Task Plan

### Phase 1: Requirements Analysis (Sequential)
- [ ] P0: Stakeholder interviews (claude-code)
- [ ] P0: User research synthesis (claude-code)
- [ ] P0: Competitive analysis (gemini)
- [ ] P0: Document user stories (claude-code)
- [ ] P1: Prioritize requirements (MoSCoW) (claude-code)

### Phase 2: Technical Design (Sequential)
- [ ] P0: System architecture design (claude-code)
- [ ] P0: Database schema design (gemini)
- [ ] P0: API contract design (gemini)
- [ ] P1: UI/UX wireframes (cursor-agent)
- [ ] P1: Technical feasibility review (claude-code)

### Phase 3: Implementation (Parallel)
- [ ] P0: Core feature A (gemini)
- [ ] P0: Core feature B (aider)
- [ ] P1: Secondary feature C (gemini)
- [ ] P1: Integration layer (gemini)

### Phase 4: Testing & QA (Parallel)
- [ ] P0: Unit test suite (cursor-agent)
- [ ] P0: Integration tests (cursor-agent)
- [ ] P1: E2E tests (cursor-agent)
- [ ] P1: Performance testing (gemini)
- [ ] P2: Security audit (claude-code)

### Phase 5: Documentation (Parallel)
- [ ] P1: API documentation (gemini)
- [ ] P1: User documentation (gemini)
- [ ] P2: Technical documentation (claude-code)
- [ ] P2: Release notes (gemini)

### Phase 6: Deployment (Sequential)
- [ ] P0: Staging deployment (claude-code)
- [ ] P0: QA verification (cursor-agent)
- [ ] P0: Production deployment (claude-code)
- [ ] P1: Post-deployment monitoring (claude-code)
`;

// ============ MVP TEMPLATE ============

export const SPEC_TEMPLATE_MVP = `## MVP Definition
**Core Value Proposition:** [One sentence describing the core value]

## Problem-Solution Fit
- **Problem:** [The specific problem being solved]
- **Solution:** [How MVP solves it]
- **Unique Value:** [What makes this approach unique]

## Core Features (Must Have)
Only include features essential to proving the core value:

| Feature | Why Essential | Minimal Implementation |
|---------|--------------|----------------------|
| [Feature 1] | [Reason] | [Simplest version] |
| [Feature 2] | [Reason] | [Simplest version] |
| [Feature 3] | [Reason] | [Simplest version] |

## Explicitly Excluded (Will NOT Build)
- [ ] [Feature that seems nice but isn't essential]
- [ ] [Polish that can wait]
- [ ] [Edge case handling that isn't critical]

## Success Criteria
- [ ] Users can complete the core flow
- [ ] Core value proposition is demonstrable
- [ ] Performance is acceptable (not perfect)
- [ ] No critical bugs in happy path

## Timeline
**Target:** [X hours/days] - Speed is priority

## Technical Debt Accepted
- [ ] Minimal error handling
- [ ] Basic UI (functional, not polished)
- [ ] Limited test coverage
- [ ] Hardcoded configurations
`;

export const TASK_PLAN_TEMPLATE_MVP = `## MVP Task Plan (Speed-Focused)

### Phase 1: Core Feature ID (30 min)
- [ ] P0: Define the ONE core feature (claude-code)
- [ ] P0: Cut everything that isn't essential (claude-code)
- [ ] P0: Define minimal success criteria (claude-code)

### Phase 2: Rapid Prototyping (2-3 hours)
- [ ] P0: Setup minimal project structure (gemini)
- [ ] P0: Implement core feature v1 (gemini)
- [ ] P0: Basic working UI (aider)
- [ ] P1: Connect frontend to backend (gemini)

### Phase 3: User Flow (1 hour)
- [ ] P0: Implement primary user journey (gemini)
- [ ] P1: Basic error states (not all edge cases) (aider)
- [ ] P2: Minimal polish on critical screens (cursor-agent)

### Phase 4: Validation (30 min)
- [ ] P0: Smoke test - does core flow work? (cursor-agent)
- [ ] P0: Fix showstopper bugs only (gemini)
- [ ] P1: Prepare demo (claude-code)

## Speed Rules
- No perfectionism - "good enough" is the goal
- If it works, ship it
- Technical debt is acceptable
- Skip nice-to-haves ruthlessly
`;

// ============ ARCHITECTURE TEMPLATE ============

export const SPEC_TEMPLATE_ARCHITECTURE = `## Architecture Overview
**System Name:** [Name]
**Architecture Style:** [Monolith/Microservices/Serverless/etc]

## Current State Analysis
### Existing Architecture
[Describe current system if applicable]

### Pain Points
1. [Current problem 1]
2. [Current problem 2]

### Constraints
- Technical: [Constraints]
- Business: [Constraints]
- Timeline: [Constraints]

## Target Architecture

### High-Level Design
[Description of target architecture]

### Key Components
| Component | Responsibility | Technology |
|-----------|---------------|------------|
| [Component] | [What it does] | [Tech stack] |

### Data Flow
[Describe how data flows through the system]

### Integration Points
| System | Protocol | Purpose |
|--------|----------|---------|
| [System] | [REST/GraphQL/gRPC] | [Purpose] |

## Architecture Decisions

### ADR-001: [Decision Title]
- **Status:** Proposed/Accepted/Deprecated
- **Context:** [Why is this decision needed?]
- **Decision:** [What was decided]
- **Consequences:** [Trade-offs]

## Quality Attributes
| Attribute | Target | Strategy |
|-----------|--------|----------|
| Performance | [Target] | [How to achieve] |
| Scalability | [Target] | [How to achieve] |
| Security | [Target] | [How to achieve] |
| Reliability | [Target] | [How to achieve] |

## Migration Strategy (if applicable)
1. [Phase 1 approach]
2. [Phase 2 approach]
3. [Phase 3 approach]

## Risks
| Risk | Impact | Mitigation |
|------|--------|------------|
| [Risk] | [Impact] | [Strategy] |
`;

export const TASK_PLAN_TEMPLATE_ARCHITECTURE = `## Architecture Task Plan

### Phase 1: Discovery & Analysis
- [ ] P0: Document current architecture (claude-code)
- [ ] P0: Identify pain points and constraints (claude-code)
- [ ] P0: Gather requirements (claude-code)
- [ ] P1: Stakeholder alignment (claude-code)

### Phase 2: Design
- [ ] P0: Create high-level architecture design (claude-code)
- [ ] P0: Define component boundaries (claude-code)
- [ ] P0: Design data models (gemini)
- [ ] P0: Define APIs and contracts (gemini)
- [ ] P1: Create architecture diagrams (claude-code)
- [ ] P1: Document ADRs (claude-code)

### Phase 3: Validation
- [ ] P0: Technical feasibility review (claude-code)
- [ ] P0: Security review (claude-code)
- [ ] P1: Performance modeling (gemini)
- [ ] P1: Cost estimation (claude-code)

### Phase 4: Migration Planning (if applicable)
- [ ] P0: Gap analysis (claude-code)
- [ ] P0: Define migration phases (claude-code)
- [ ] P1: Risk assessment (claude-code)
- [ ] P1: Rollback strategy (claude-code)

### Phase 5: Implementation
- [ ] P0: Setup new component structure (gemini)
- [ ] P0: Implement core components (gemini)
- [ ] P0: Integration layer (gemini)
- [ ] P1: Migrate data/services (aider)

### Phase 6: Verification
- [ ] P0: Integration testing (cursor-agent)
- [ ] P0: Performance testing (gemini)
- [ ] P1: Documentation update (gemini)
- [ ] P1: Runbook creation (claude-code)
`;

export const ARCHITECTURE_TEMPLATE_SYSTEM = `\`\`\`mermaid
graph TB
    subgraph "Frontend"
        UI[React App]
        STATE[State Management]
    end

    subgraph "API Layer"
        GW[API Gateway]
        AUTH[Auth Service]
    end

    subgraph "Backend Services"
        SVC1[Service A]
        SVC2[Service B]
        SVC3[Service C]
    end

    subgraph "Data Layer"
        DB[(Database)]
        CACHE[(Cache)]
        QUEUE[Message Queue]
    end

    subgraph "External"
        EXT1[External API 1]
        EXT2[External API 2]
    end

    UI --> GW
    GW --> AUTH
    AUTH --> SVC1
    AUTH --> SVC2
    SVC1 --> DB
    SVC1 --> CACHE
    SVC2 --> QUEUE
    SVC3 --> EXT1
    SVC3 --> EXT2
\`\`\`
`;

// ============ COMPLETE TEMPLATES ARRAY ============

export const PLAN_TEMPLATES: PlanTemplate[] = [
  // TDD Template
  {
    id: 'tdd-standard',
    name: 'Test-Driven Development',
    description: 'Red-Green-Refactor cycle for quality-first development',
    category: 'tdd',
    recommendedAIs: ['claude-code', 'cursor-agent', 'gemini'],
    phases: [
      {
        name: 'Red Phase',
        description: 'Write failing tests first',
        tasks: ['Analyze requirements', 'Design test cases', 'Write failing tests', 'Verify tests fail'],
        estimatedDuration: '30min',
      },
      {
        name: 'Green Phase',
        description: 'Implement minimum code to pass tests',
        tasks: ['Implement minimal solution', 'Run tests', 'Fix failures'],
        estimatedDuration: '1h',
      },
      {
        name: 'Refactor Phase',
        description: 'Improve code while keeping tests green',
        tasks: ['Identify improvements', 'Refactor code', 'Verify tests pass', 'Update docs'],
        estimatedDuration: '45min',
      },
    ],
    fields: {
      spec: SPEC_TEMPLATE_TDD,
      skills: SKILLS_TEMPLATE,
      aiPlan: AI_PLAN_TEMPLATE_DISCUSSION,
      taskPlan: TASK_PLAN_TEMPLATE_TDD,
      artifacts: `## TDD Artifacts
- [ ] Test suite (unit tests)
- [ ] Test suite (integration tests)
- [ ] Implementation code
- [ ] Coverage report (>= 90%)
- [ ] Refactoring notes
`,
      architecture: ARCHITECTURE_TEMPLATE_COMPONENT,
    },
  },

  // PRD Template
  {
    id: 'prd-standard',
    name: 'Product Requirements Document',
    description: 'Comprehensive product specification and planning',
    category: 'prd',
    recommendedAIs: ['claude-code', 'gemini', 'cursor-agent', 'aider'],
    phases: [
      {
        name: 'Requirements Analysis',
        description: 'Gather and document all requirements',
        tasks: ['Stakeholder analysis', 'User stories', 'Requirements docs', 'Scope definition'],
        estimatedDuration: '2h',
      },
      {
        name: 'Technical Design',
        description: 'Design the technical solution',
        tasks: ['Architecture design', 'API design', 'Database design', 'UI wireframes'],
        estimatedDuration: '3h',
      },
      {
        name: 'Implementation',
        description: 'Build the product',
        tasks: ['Setup project', 'Core implementation', 'Feature implementation', 'Integration'],
        estimatedDuration: '8h',
      },
      {
        name: 'Testing & QA',
        description: 'Comprehensive testing',
        tasks: ['Unit tests', 'Integration tests', 'E2E tests', 'Performance tests'],
        estimatedDuration: '4h',
      },
      {
        name: 'Documentation',
        description: 'Complete documentation',
        tasks: ['API docs', 'User docs', 'Dev docs'],
        estimatedDuration: '2h',
      },
      {
        name: 'Deployment',
        description: 'Deploy and release',
        tasks: ['Staging deploy', 'Final review', 'Production deploy', 'Verification'],
        estimatedDuration: '1h',
      },
    ],
    fields: {
      spec: SPEC_TEMPLATE_PRD,
      skills: SKILLS_TEMPLATE,
      aiPlan: AI_PLAN_TEMPLATE_DISCUSSION,
      taskPlan: TASK_PLAN_TEMPLATE_PRD,
      artifacts: `## PRD Artifacts
- [ ] PRD document (complete)
- [ ] Technical design document
- [ ] API documentation
- [ ] Database schema
- [ ] UI/UX designs
- [ ] Test suite
- [ ] User documentation
- [ ] Release notes
`,
      architecture: ARCHITECTURE_TEMPLATE_FLOW,
    },
  },

  // MVP Template
  {
    id: 'mvp-standard',
    name: 'Minimum Viable Product',
    description: 'Rapid prototyping with core features only',
    category: 'mvp',
    recommendedAIs: ['gemini', 'aider'],
    phases: [
      {
        name: 'Core Feature ID',
        description: 'Identify absolute minimum features',
        tasks: ['Define core value', 'Identify must-haves', 'Cut non-essentials'],
        estimatedDuration: '30min',
      },
      {
        name: 'Rapid Prototyping',
        description: 'Build working prototype quickly',
        tasks: ['Setup minimal structure', 'Build core feature', 'Basic UI'],
        estimatedDuration: '2h',
      },
      {
        name: 'User Flow',
        description: 'Complete main user journey',
        tasks: ['Primary user flow', 'Error handling', 'Quick polish'],
        estimatedDuration: '1h',
      },
      {
        name: 'Validation',
        description: 'Ensure MVP works',
        tasks: ['Smoke testing', 'Fix critical bugs', 'Demo preparation'],
        estimatedDuration: '30min',
      },
    ],
    fields: {
      spec: SPEC_TEMPLATE_MVP,
      aiPlan: AI_PLAN_TEMPLATE_PARALLEL,
      taskPlan: TASK_PLAN_TEMPLATE_MVP,
      artifacts: `## MVP Artifacts (Minimal)
- [ ] Working prototype
- [ ] Core feature functional
- [ ] Primary user flow complete
- [ ] Demo-ready
`,
    },
  },

  // Architecture Template
  {
    id: 'architecture-standard',
    name: 'System Architecture',
    description: 'Design and implement system architecture',
    category: 'architecture',
    recommendedAIs: ['claude-code', 'gemini', 'cursor-agent'],
    phases: [
      {
        name: 'Discovery',
        description: 'Analyze current state and requirements',
        tasks: ['Document current architecture', 'Identify pain points', 'Gather requirements'],
        estimatedDuration: '1h',
      },
      {
        name: 'Design',
        description: 'Design target architecture',
        tasks: ['High-level design', 'Component design', 'Interface design', 'Create diagrams'],
        estimatedDuration: '2h',
      },
      {
        name: 'Validation',
        description: 'Validate the design',
        tasks: ['Feasibility review', 'Security review', 'Performance modeling'],
        estimatedDuration: '1h',
      },
      {
        name: 'Migration Planning',
        description: 'Plan the migration path',
        tasks: ['Gap analysis', 'Migration phases', 'Risk assessment'],
        estimatedDuration: '1h',
      },
      {
        name: 'Implementation',
        description: 'Implement architectural changes',
        tasks: ['Setup structure', 'Implement components', 'Integration'],
        estimatedDuration: '4h',
      },
    ],
    fields: {
      spec: SPEC_TEMPLATE_ARCHITECTURE,
      skills: SKILLS_TEMPLATE,
      aiPlan: AI_PLAN_TEMPLATE_CONSENSUS,
      taskPlan: TASK_PLAN_TEMPLATE_ARCHITECTURE,
      artifacts: `## Architecture Artifacts
- [ ] Current state documentation
- [ ] Target architecture document
- [ ] Architecture diagrams (Mermaid)
- [ ] ADRs (Architecture Decision Records)
- [ ] Migration plan
- [ ] Runbooks
`,
      architecture: ARCHITECTURE_TEMPLATE_SYSTEM,
    },
  },

  // Standard Feature Template (existing)
  {
    id: 'feature-standard',
    name: 'Standard Feature',
    description: 'Complete template for new feature development',
    category: 'feature',
    fields: {
      spec: SPEC_TEMPLATE_FEATURE,
      skills: SKILLS_TEMPLATE,
      aiPlan: AI_PLAN_TEMPLATE_DISCUSSION,
      taskPlan: TASK_PLAN_TEMPLATE,
      artifacts: ARTIFACTS_TEMPLATE,
      architecture: ARCHITECTURE_TEMPLATE_COMPONENT,
    },
  },
  {
    id: 'bugfix-standard',
    name: 'Bug Fix',
    description: 'Template for bug investigation and fix',
    category: 'bugfix',
    fields: {
      spec: SPEC_TEMPLATE_BUGFIX,
      aiPlan: AI_PLAN_TEMPLATE_DISCUSSION,
      taskPlan: `## Bug Fix Task Plan

### Phase 1: Investigation
- [ ] P0: Reproduce the bug (claude-code)
- [ ] P0: Identify root cause (claude-code)
- [ ] P1: Document affected areas (gemini)

### Phase 2: Fix
- [ ] P0: Implement fix (gemini)
- [ ] P0: Write regression tests (cursor-agent)
- [ ] P1: Verify fix in all scenarios (aider)

### Phase 3: Validation
- [ ] P0: Full test suite passes (claude-code)
- [ ] P1: Code review (cursor-agent)
`,
      artifacts: `## Bug Fix Artifacts
- [ ] Root cause analysis document
- [ ] Fix implementation
- [ ] Regression tests
- [ ] PR with detailed description
`,
    },
  },
  {
    id: 'refactor-standard',
    name: 'Code Refactoring',
    description: 'Template for refactoring existing code',
    category: 'refactor',
    fields: {
      spec: SPEC_TEMPLATE_REFACTOR,
      aiPlan: AI_PLAN_TEMPLATE_CONSENSUS,
      taskPlan: `## Refactoring Task Plan

### Phase 1: Analysis
- [ ] P0: Analyze current implementation (claude-code)
- [ ] P0: Identify improvement areas (all AIs - consensus)
- [ ] P1: Create migration plan (claude-code)

### Phase 2: Implementation
- [ ] P0: Implement core changes (gemini)
- [ ] P0: Update tests (cursor-agent)
- [ ] P1: Update dependent code (aider)

### Phase 3: Verification
- [ ] P0: Run full test suite (all)
- [ ] P0: Performance comparison (claude-code)
- [ ] P1: Documentation update (gemini)
`,
    },
  },
  {
    id: 'parallel-tasks',
    name: 'Parallel Tasks',
    description: 'Template for multiple parallel workstreams',
    category: 'feature',
    fields: {
      aiPlan: AI_PLAN_TEMPLATE_PARALLEL,
      taskPlan: `## Parallel Task Plan

### Workstream A (gemini)
- [ ] P0: Task A1
- [ ] P0: Task A2
- [ ] P1: Task A3

### Workstream B (aider)
- [ ] P0: Task B1
- [ ] P0: Task B2
- [ ] P1: Task B3

### Workstream C (cursor-agent)
- [ ] P1: Review A
- [ ] P1: Review B
- [ ] P2: Integration test

### Merge Phase (claude-code)
- [ ] P0: Merge all workstreams
- [ ] P0: Resolve conflicts
- [ ] P1: Final verification
`,
    },
  },
];

// ============ AI PROMPT TEMPLATES FOR GENERATION ============

export const AI_GENERATION_PROMPTS = {
  spec: (title: string, context?: string) => `
Generate a comprehensive specification for a plan titled: "${title}"

${context ? `Additional context: ${context}` : ''}

Include:
1. Clear objectives (primary and secondary)
2. Functional requirements with IDs
3. Non-functional requirements
4. Scope (in/out)
5. Acceptance criteria as checkboxes
6. Dependencies and risks

Format as Markdown.
`,

  skills: (spec: string) => `
Based on this specification, extract the required skills and technologies:

${spec}

List:
1. Core technologies (languages, frameworks)
2. UI/UX libraries
3. State management approach
4. Testing tools
5. Any specialized tools or APIs

Format as a Markdown list.
`,

  aiPlan: (spec: string, taskPlan: string) => `
Based on the spec and task plan, create an AI distribution plan:

Spec: ${spec}

Task Plan: ${taskPlan}

Create:
1. Role assignments (Lead, Support, Review) with specific AI providers
2. Collaboration mode recommendation (discussion/parallel/consensus)
3. Execution phases with AI assignments
4. Fallback strategy

Format as Markdown tables.
`,

  taskPlan: (spec: string) => `
Break down this specification into a detailed task plan:

${spec}

Create:
1. Phased approach (Setup, Implementation, Integration, Finalization)
2. Each task with priority (P0/P1/P2)
3. AI provider assignment for each task
4. Dependencies marked
5. Checkboxes for tracking

Format as Markdown with phases and checkbox lists.
`,

  artifacts: (spec: string, taskPlan: string) => `
Based on the spec and task plan, list expected artifacts:

Spec: ${spec}

Task Plan: ${taskPlan}

List:
1. Code deliverables
2. Test coverage requirements
3. Documentation needs
4. Review artifacts
5. Deployment requirements

Format as Markdown checkbox lists.
`,

  architecture: (spec: string, componentName?: string) => `
Create a Mermaid architecture diagram for:

Spec: ${spec}

${componentName ? `Focus on component: ${componentName}` : ''}

Create ONE of these diagrams (choose most appropriate):
1. Component hierarchy (graph TD)
2. Sequence diagram for main flow
3. State machine for complex state

Return ONLY the Mermaid code block.
`,
};

// ============ HELPER FUNCTIONS ============

/**
 * Get template by ID
 */
export function getTemplateById(id: string): PlanTemplate | undefined {
  return PLAN_TEMPLATES.find(t => t.id === id);
}

/**
 * Get templates by category
 */
export function getTemplatesByCategory(category: PlanCategory): PlanTemplate[] {
  return PLAN_TEMPLATES.filter(t => t.category === category);
}

/**
 * Get template by type (TDD, PRD, MVP, Architecture)
 */
export function getTemplateByType(type: 'tdd' | 'prd' | 'mvp' | 'architecture'): PlanTemplate | undefined {
  return PLAN_TEMPLATES.find(t => t.id === `${type}-standard`);
}

/**
 * Detect best template from prompt keywords
 */
export function detectTemplateFromPrompt(prompt: string): PlanTemplate {
  const lowercasePrompt = prompt.toLowerCase();

  // TDD keywords
  if (/\b(tdd|test.driven|test.first|red.green|refactor)\b/.test(lowercasePrompt)) {
    return getTemplateById('tdd-standard') || PLAN_TEMPLATES[0];
  }

  // PRD keywords
  if (/\b(prd|product.requirements?|user.stor(y|ies)|specification)\b/.test(lowercasePrompt)) {
    return getTemplateById('prd-standard') || PLAN_TEMPLATES[0];
  }

  // MVP keywords
  if (/\b(mvp|minimum.viable|rapid.prototype?|quick|lean)\b/.test(lowercasePrompt)) {
    return getTemplateById('mvp-standard') || PLAN_TEMPLATES[0];
  }

  // Architecture keywords
  if (/\b(architecture|system.design|component|migrate?|refactor)\b/.test(lowercasePrompt)) {
    return getTemplateById('architecture-standard') || PLAN_TEMPLATES[0];
  }

  // Bug fix keywords
  if (/\b(bug|fix|error|issue|broken|crash)\b/.test(lowercasePrompt)) {
    return getTemplateById('bugfix-standard') || PLAN_TEMPLATES[0];
  }

  // Default to feature template
  return getTemplateById('feature-standard') || PLAN_TEMPLATES[0];
}

/**
 * Apply template to empty fields only
 */
export function applyTemplate(
  currentFields: Partial<PlanFieldTemplates>,
  template: PlanTemplate,
  overwrite = false
): PlanFieldTemplates {
  const result: PlanFieldTemplates = {
    spec: '',
    skills: '',
    aiPlan: '',
    taskPlan: '',
    artifacts: '',
    architecture: '',
  };

  const fields = ['spec', 'skills', 'aiPlan', 'taskPlan', 'artifacts', 'architecture'] as const;

  for (const field of fields) {
    if (overwrite || !currentFields[field]?.trim()) {
      result[field] = template.fields[field] || '';
    } else {
      result[field] = currentFields[field] || '';
    }
  }

  return result;
}
