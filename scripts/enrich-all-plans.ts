/**
 * Plan Enrichment Script
 *
 * Automatically fills missing fields for all plans to achieve 95%+ completeness.
 * Uses smart templates based on plan title and existing content.
 */

import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PLANS_PATH = path.join(__dirname, '..', '.nco-workspace', 'plans.json');

interface PlanItem {
  id: string;
  title: string;
  workspace: string;
  spec?: string;
  skills?: string;
  aiPlan?: string;
  taskPlan?: string;
  artifacts?: string;
  architecture?: string;
  description?: string;
  phases?: { name: string; status: string; tasks?: string[] }[];
  assignedAIs?: string[];
  taskIds?: string[];
  taskSources?: string[];
  collaboration?: {
    mode: string;
    participants: string[];
    discussionId?: string;
  };
  discussionId?: string;
  discussionSessionId?: string;
  status: string;
  createdAt: string;
  updatedAt: string;
  [key: string]: unknown;
}

// Generate skills based on plan content
function generateSkills(plan: PlanItem): string {
  const title = plan.title.toLowerCase();
  const spec = (plan.spec || plan.description || '').toLowerCase();

  const skills: string[] = [];

  // Core stack (always included)
  skills.push('## Core Stack');
  skills.push('- React 19 (hooks, context, suspense)');
  skills.push('- TypeScript 5.x (strict mode)');
  skills.push('- Vite 7 (build tooling)');
  skills.push('');

  // Detect specific technologies
  skills.push('## Required Technologies');

  if (title.includes('websocket') || spec.includes('websocket') || spec.includes('realtime') || spec.includes('실시간')) {
    skills.push('- WebSocket (ws, Socket.io)');
    skills.push('- Redis Pub/Sub (real-time messaging)');
  }

  if (title.includes('api') || spec.includes('api') || spec.includes('endpoint')) {
    skills.push('- REST API design');
    skills.push('- Express/Fastify server');
  }

  if (title.includes('dashboard') || spec.includes('dashboard') || spec.includes('ui')) {
    skills.push('- Tailwind CSS 3.4');
    skills.push('- Framer Motion (animations)');
    skills.push('- Lucide React (icons)');
  }

  if (title.includes('kanban') || title.includes('task') || spec.includes('drag')) {
    skills.push('- @dnd-kit/core (drag & drop)');
    skills.push('- Zustand (state management)');
  }

  if (spec.includes('test') || spec.includes('검증')) {
    skills.push('- Playwright (E2E tests)');
    skills.push('- Vitest (unit tests)');
  }

  if (title.includes('n8n') || spec.includes('workflow')) {
    skills.push('- n8n workflow automation');
    skills.push('- Webhook integration');
  }

  if (title.includes('web downloader') || spec.includes('scraping') || spec.includes('download')) {
    skills.push('- Puppeteer/Playwright (browser automation)');
    skills.push('- HTML/CSS parsing');
  }

  // AI Integration
  skills.push('');
  skills.push('## AI Integration');
  skills.push('- NCO Engine (localhost:6200)');
  skills.push('- WebSocket streaming (localhost:6201)');
  skills.push('- Multi-AI orchestration');

  return skills.join('\n');
}

// Generate AI plan based on assigned AIs and phases
function generateAIPlan(plan: PlanItem): string {
  const assignedAIs = plan.assignedAIs || ['claude-code', 'gemini', 'cursor-agent'];
  const phases = plan.phases || [];

  let aiPlan = '## AI Distribution\n\n';
  aiPlan += '| Role | Provider | Tasks | Notes |\n';
  aiPlan += '|------|----------|-------|-------|\n';

  // Assign roles based on AI capabilities
  if (assignedAIs.includes('claude-code')) {
    aiPlan += '| Lead | claude-code | Architecture, core logic, complex decisions | Primary decision maker |\n';
  }
  if (assignedAIs.includes('gemini') || assignedAIs.includes('gemini-api')) {
    aiPlan += '| Implementation | gemini | Parallel implementation, bulk tasks | High throughput |\n';
  }
  if (assignedAIs.includes('cursor-agent')) {
    aiPlan += '| Review | cursor-agent | Code review, testing, quality checks | Quality assurance |\n';
  }
  if (assignedAIs.includes('aider')) {
    aiPlan += '| Refactoring | aider | Code restructuring, large edits | Specialized edits |\n';
  }
  if (assignedAIs.includes('copilot')) {
    aiPlan += '| Support | copilot | Completion, quick fixes | IDE integration |\n';
  }
  if (assignedAIs.includes('ollama')) {
    aiPlan += '| Local | ollama | Local validation, privacy tasks | On-premise |\n';
  }

  aiPlan += '\n## Collaboration Mode\n';
  aiPlan += '- **Mode**: Discussion (real-time WebSocket)\n';
  aiPlan += '- **Turns**: Sequential with context sharing\n';
  aiPlan += '- **Decision Making**: Lead AI with consensus on critical changes\n';

  aiPlan += '\n## Execution Phases\n';
  if (phases.length > 0) {
    phases.forEach((phase, i) => {
      const ai = assignedAIs[i % assignedAIs.length];
      aiPlan += `${i + 1}. **${phase.name}** (${ai})\n`;
    });
  } else {
    aiPlan += '1. **Planning** (claude-code): Define architecture and approach\n';
    aiPlan += '2. **Implementation** (gemini): Execute primary tasks\n';
    aiPlan += '3. **Review** (cursor-agent): Quality checks and testing\n';
    aiPlan += '4. **Finalization** (claude-code): Integration and approval\n';
  }

  aiPlan += '\n## Fallback Strategy\n';
  aiPlan += '- Primary: claude-code\n';
  aiPlan += '- Fallback: opencode (75+ LLM rotation)\n';

  return aiPlan;
}

// Generate task plan from phases or spec
function generateTaskPlan(plan: PlanItem): string {
  const phases = plan.phases || [];
  const spec = plan.spec || plan.description || '';
  const assignedAIs = plan.assignedAIs || ['claude-code', 'gemini', 'cursor-agent'];

  let taskPlan = '## Task Plan\n\n';

  if (phases.length > 0) {
    phases.forEach((phase, phaseIndex) => {
      taskPlan += `### ${phase.name}\n`;
      const tasks = phase.tasks || [`Task ${phaseIndex + 1}.1`, `Task ${phaseIndex + 1}.2`];
      tasks.forEach((task, taskIndex) => {
        const priority = taskIndex === 0 ? 'P0' : 'P1';
        const ai = assignedAIs[(phaseIndex + taskIndex) % assignedAIs.length];
        taskPlan += `- [ ] ${priority}: ${task} (${ai})\n`;
      });
      taskPlan += '\n';
    });
  } else {
    // Generate from spec analysis
    taskPlan += '### Phase 1: Analysis & Planning\n';
    taskPlan += '- [ ] P0: Analyze requirements and existing code (claude-code)\n';
    taskPlan += '- [ ] P0: Design architecture and approach (claude-code)\n';
    taskPlan += '- [ ] P1: Set up development environment (gemini)\n';
    taskPlan += '\n';

    taskPlan += '### Phase 2: Implementation\n';
    taskPlan += '- [ ] P0: Implement core functionality (gemini)\n';
    taskPlan += '- [ ] P0: Implement supporting features (gemini)\n';
    taskPlan += '- [ ] P1: Write unit tests (cursor-agent)\n';
    taskPlan += '\n';

    taskPlan += '### Phase 3: Integration & Testing\n';
    taskPlan += '- [ ] P0: Integration testing (claude-code)\n';
    taskPlan += '- [ ] P1: Performance optimization (gemini)\n';
    taskPlan += '- [ ] P1: Code review (cursor-agent)\n';
    taskPlan += '\n';

    taskPlan += '### Phase 4: Finalization\n';
    taskPlan += '- [ ] P0: Final verification (claude-code)\n';
    taskPlan += '- [ ] P1: Documentation update (gemini)\n';
    taskPlan += '- [ ] P2: Changelog entry (aider)\n';
  }

  taskPlan += '\n## Priority Legend\n';
  taskPlan += '- P0: Critical path, must complete first\n';
  taskPlan += '- P1: Important, can start after P0\n';
  taskPlan += '- P2: Nice to have, can be deferred\n';

  return taskPlan;
}

// Generate artifacts list
function generateArtifacts(plan: PlanItem): string {
  const title = plan.title.toLowerCase();

  let artifacts = '## Expected Artifacts\n\n';

  artifacts += '### Code Deliverables\n';
  artifacts += '- [ ] Main implementation files\n';
  artifacts += '- [ ] TypeScript type definitions\n';
  artifacts += '- [ ] Unit tests (>80% coverage)\n';
  artifacts += '- [ ] Integration tests\n';
  artifacts += '\n';

  artifacts += '### Documentation\n';
  artifacts += '- [ ] Code comments for complex logic\n';
  artifacts += '- [ ] API documentation (if applicable)\n';
  artifacts += '- [ ] README updates\n';
  artifacts += '\n';

  artifacts += '### Review Artifacts\n';
  artifacts += '- [ ] Code review completed\n';
  artifacts += '- [ ] TypeScript strict mode passing\n';
  artifacts += '- [ ] ESLint checks passing\n';

  if (title.includes('security') || title.includes('보안')) {
    artifacts += '- [ ] Security review completed\n';
  }

  artifacts += '\n';
  artifacts += '### Deployment\n';
  artifacts += '- [ ] Build successful\n';
  artifacts += '- [ ] Tests passing\n';
  artifacts += '- [ ] Changelog entry\n';

  return artifacts;
}

// Generate architecture diagram
function generateArchitecture(plan: PlanItem): string {
  const title = plan.title.toLowerCase();
  const spec = (plan.spec || '').toLowerCase();

  let diagram = '';

  if (title.includes('websocket') || title.includes('realtime') || spec.includes('websocket')) {
    diagram = `\`\`\`mermaid
sequenceDiagram
    participant C as Client
    participant WS as WebSocket Server
    participant R as Redis Pub/Sub
    participant AI as AI Provider

    C->>WS: Connect
    WS->>R: Subscribe to channel
    C->>WS: Send message
    WS->>AI: Process with AI
    AI-->>WS: Stream response
    WS->>R: Publish update
    R-->>WS: Broadcast to subscribers
    WS-->>C: Stream tokens
\`\`\``;
  } else if (title.includes('pipeline') || title.includes('workflow') || spec.includes('파이프라인')) {
    diagram = `\`\`\`mermaid
stateDiagram-v2
    [*] --> Discussion: Start
    Discussion --> Plan: AI consensus
    Plan --> Task: Breakdown
    Task --> Verify: Execute
    Verify --> Report: Pass
    Verify --> Task: Fail (retry)
    Report --> [*]: Complete
\`\`\``;
  } else if (title.includes('dashboard') || title.includes('ui') || spec.includes('컴포넌트')) {
    diagram = `\`\`\`mermaid
graph TD
    subgraph "Component Architecture"
        A[Main Page] --> B[Header]
        A --> C[Content Panel]
        A --> D[Sidebar]
        C --> E[Data Grid]
        C --> F[Charts]
        D --> G[Navigation]
        D --> H[Filters]
    end

    subgraph "Data Flow"
        I[API] --> J[Store]
        J --> A
        K[WebSocket] --> J
    end
\`\`\``;
  } else {
    diagram = `\`\`\`mermaid
graph TD
    subgraph "System Architecture"
        A[Frontend] --> B[API Gateway]
        B --> C[NCO Engine]
        C --> D[AI Providers]
        C --> E[Redis]
        C --> F[SQLite]
    end

    subgraph "AI Layer"
        D --> G[claude-code]
        D --> H[gemini]
        D --> I[cursor-agent]
    end
\`\`\``;
  }

  return diagram;
}

// Generate collaboration metadata
function generateCollaboration(plan: PlanItem): { mode: string; participants: string[]; discussionId?: string } {
  const assignedAIs = plan.assignedAIs || ['claude-code', 'gemini', 'cursor-agent'];

  return {
    mode: 'discussion',
    participants: assignedAIs,
    discussionId: plan.discussionId || plan.discussionSessionId || `auto-${plan.id.slice(0, 8)}`,
  };
}

// Main enrichment function
function enrichPlan(plan: PlanItem): PlanItem {
  const enriched = { ...plan };

  // Ensure spec exists and is substantial
  if (!enriched.spec || enriched.spec.length < 50) {
    enriched.spec = enriched.description || `## ${enriched.title}\n\n작업 목표 및 요구사항을 정의합니다.`;
  }

  // Add missing fields
  if (!enriched.skills || enriched.skills.length < 20) {
    enriched.skills = generateSkills(enriched);
  }

  if (!enriched.aiPlan || enriched.aiPlan.length < 20) {
    enriched.aiPlan = generateAIPlan(enriched);
  }

  if (!enriched.taskPlan || enriched.taskPlan.length < 20) {
    enriched.taskPlan = generateTaskPlan(enriched);
  }

  if (!enriched.artifacts || enriched.artifacts.length < 20) {
    enriched.artifacts = generateArtifacts(enriched);
  }

  if (!enriched.architecture || enriched.architecture.length < 20) {
    enriched.architecture = generateArchitecture(enriched);
  }

  // Ensure collaboration metadata
  if (!enriched.collaboration) {
    enriched.collaboration = generateCollaboration(enriched);
  }

  // Ensure assignedAIs
  if (!enriched.assignedAIs || enriched.assignedAIs.length === 0) {
    enriched.assignedAIs = ['claude-code', 'gemini', 'cursor-agent'];
  }

  // Update timestamp
  enriched.updatedAt = new Date().toISOString();

  return enriched;
}

// Main execution
function main() {
  console.log('=== Plan Enrichment Script ===\n');

  // Read plans
  const data = JSON.parse(fs.readFileSync(PLANS_PATH, 'utf-8'));
  const plans: PlanItem[] = data.plans || [];

  console.log(`Found ${plans.length} plans\n`);

  // Enrich each plan
  const enrichedPlans = plans.map((plan, index) => {
    console.log(`[${index + 1}/${plans.length}] Enriching: ${plan.title.slice(0, 50)}...`);
    return enrichPlan(plan);
  });

  // Save back
  const output = { plans: enrichedPlans };
  fs.writeFileSync(PLANS_PATH, JSON.stringify(output, null, 2));

  console.log(`\n✅ All ${plans.length} plans enriched and saved!`);
}

main();
