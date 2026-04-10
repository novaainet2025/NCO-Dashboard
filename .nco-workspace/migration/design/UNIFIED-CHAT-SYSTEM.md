# Unified Chat System Design

**Phase 4: Chat & Collaboration Features**
**Document Version:** 1.0
**Date:** 2025-11-27
**Status:** Design Complete

---

## Table of Contents

1. [Executive Summary](#executive-summary)
2. [Current Implementation Analysis](#current-implementation-analysis)
3. [Chat Mode Designs](#chat-mode-designs)
4. [Component Architecture](#component-architecture)
5. [API Specifications](#api-specifications)
6. [WebSocket Events](#websocket-events)
7. [State Management](#state-management)
8. [Implementation Roadmap](#implementation-roadmap)

---

## Executive Summary

### Vision
Create a unified chat system supporting **5 collaboration modes** that enable seamless AI orchestration through different interaction patterns. The system consolidates existing chat implementations (`NCOIntegratedChat`, `ChatSidebar`, `CollaborationPage`) into a single, mode-aware interface.

### 5 Chat Modes

| Mode | Purpose | Use Case | Complexity |
|------|---------|----------|------------|
| **Individual** | 1:1 AI conversation | Direct AI interaction with history | Simple |
| **Parallel** | Multi-AI concurrent requests | Compare AI responses side-by-side | Medium |
| **Discussion** | AI-to-AI debate | Explore different perspectives | High |
| **Consensus** | Collaborative decision-making | Reach agreement on solutions | High |
| **Delegation** | Task distribution | Workflow automation and load balancing | Medium |

### Key Design Principles

1. **Mode-First Architecture**: Single interface that adapts based on selected mode
2. **Backward Compatibility**: Preserve existing API contracts (`/api/chat/messages`, `/api/chat/collaborate`)
3. **Real-time First**: WebSocket-driven for instant updates
4. **Scalable State**: Redis-backed for multi-client synchronization

---

## Current Implementation Analysis

### Existing Components

#### 1. NCOIntegratedChat (`src/components/NCOIntegratedChat.tsx`)
- **Purpose**: Simple 1:1 chat with NCO v2.0 API
- **Features**:
  - Uses `useNCOTask` hook
  - WebSocket streaming support (disabled in code)
  - Polling fallback (500ms interval)
  - Real-time chunks display
  - Progress tracking
- **Limitations**:
  - No mode support
  - Single AI only
  - No history management

#### 2. ChatSidebar (`src/components/chat/ChatSidebar.tsx`)
- **Purpose**: Full-featured sidebar chat with SSE
- **Features**:
  - SSE connection (`/api/chat/stream`)
  - Multi-workspace support
  - Session management
  - File attachments (drag & drop)
  - Broadcast mode (to all AIs)
  - Collaboration modes: `single`, `parallel`, `discussion`
  - Rate limit handling
  - Auto-delegation when AI becomes unavailable
  - Task cancellation
- **Limitations**:
  - Collaboration modes are partially implemented
  - No consensus mode
  - No formal discussion flow management

#### 3. CollaborationPage (`src/pages/CollaborationPage.tsx`)
- **Purpose**: Multi-tab collaboration hub
- **Tabs**:
  - Realtime Status
  - Collaboration Sessions
  - AI Messages (`AIMessagePanel`)
  - Task Delegation (`TaskDelegationPanel`)
  - Unsolved Tasks
- **Limitations**:
  - Separate from main chat flow
  - No unified mode switching

#### 4. Supporting Components
- **AIMessagePanel**: AI-to-AI messaging (async/sync modes)
- **TaskDelegationPanel**: Task delegation workflow
- **CollaborationTimeline**: Session history view
- **RealtimeStatusOverview**: Live AI status

### Technology Stack

| Layer | Technology |
|-------|-----------|
| **Frontend** | React, TypeScript, Vite |
| **State Management** | React Query (TanStack Query) |
| **Real-time** | SSE (`/api/chat/stream`), WebSocket (`ws://localhost:6201`) |
| **HTTP Client** | Fetch API, NCOClient (`nco-client.ts`) |
| **Backend** | NCO v2.0 API (`localhost:6200`), Redis |

### Current API Endpoints

```typescript
// Chat endpoints
POST   /api/chat/messages           // Send message (single AI)
POST   /api/chat/collaborate        // Start collaboration session
GET    /api/chat/stream              // SSE stream (workspace-scoped)
DELETE /api/chat/messages            // Clear messages
DELETE /api/chat/queues              // Clear AI queues
POST   /api/chat/tasks/:id/cancel   // Cancel task

// Collaboration endpoints
GET    /api/collaboration/sessions  // List sessions
POST   /api/collaboration/sessions  // Create session
GET    /api/collaboration/timeline/:id  // Session timeline

// AI-to-AI endpoints
GET    /api/ai/messages              // Get AI messages
POST   /api/ai/messages              // Send AI message

// Delegation endpoints
GET    /api/delegations              // Get delegations
POST   /api/delegations              // Create delegation
POST   /api/delegations/:id/accept  // Accept delegation
POST   /api/delegations/:id/reject  // Reject delegation

// Meta endpoints
GET    /api/chat/ais                 // List available AIs
GET    /api/chat/workspaces          // List workspaces
GET    /api/chat/sessions            // List sessions
```

---

## Chat Mode Designs

### Mode 1: Individual Mode

**Concept**: Classic 1:1 conversation with a single AI agent.

#### Features
- Direct AI selection
- Conversation history (session-scoped)
- Message streaming
- Context preservation
- File attachments support

#### User Flow
```
User → Select AI → Type Message → Send → AI Responds → Continue
```

#### State Model
```typescript
interface IndividualChatState {
  selectedAI: AIProvider;
  sessionId: string | null;
  messages: ChatMessage[];
  inputText: string;
  isLoading: boolean;
  attachments: File[];
}
```

#### UI Components
```
┌─────────────────────────────────┐
│ AI Selector: [Gemini ▼]        │
├─────────────────────────────────┤
│ Messages:                       │
│  User: "Explain async/await"    │
│  Gemini: "Async/await is..."    │
│  User: "Show example"           │
│  Gemini: [Code block]           │
├─────────────────────────────────┤
│ [📎] [Type message...] [Send]   │
└─────────────────────────────────┘
```

#### API Integration
```typescript
// Send message
POST /api/chat/messages
{
  workspace: "default",
  session: "session_123",
  content: "Explain async/await",
  ai: "gemini"
}

// Response via SSE
event: message
data: {
  type: "message",
  message: {
    id: "msg_456",
    role: "assistant",
    content: "Async/await is...",
    ai: "gemini"
  }
}
```

#### Implementation Notes
- **Existing**: Fully implemented in `ChatSidebar` (single mode)
- **Enhancement**: Add rich text editor, code highlighting
- **Priority**: Low (already working)

---

### Mode 2: Parallel Mode

**Concept**: Send same prompt to multiple AIs simultaneously, compare responses side-by-side.

#### Features
- Multi-AI selection (2-6 AIs)
- Simultaneous request dispatch
- Side-by-side response comparison
- Response timing metrics
- Quality voting (thumbs up/down per AI)

#### User Flow
```
User → Select Multiple AIs → Send Prompt → All AIs Respond Simultaneously → Compare Responses
```

#### State Model
```typescript
interface ParallelChatState {
  selectedAIs: AIProvider[];  // 2-6 AIs
  prompt: string;
  responses: Map<AIProvider, {
    content: string;
    timestamp: number;
    duration: number;
    status: 'pending' | 'completed' | 'failed';
  }>;
  votes: Map<AIProvider, 'up' | 'down' | null>;
}
```

#### UI Layout
```
┌─────────────────────────────────────────────────┐
│ Select AIs: [✓ Gemini] [✓ Codex] [✓ Ollama]    │
├─────────────────────────────────────────────────┤
│ Prompt: "What is the best sorting algorithm?"  │
│ [Send to All Selected AIs]                     │
├───────────────┬───────────────┬─────────────────┤
│ Gemini        │ Codex         │ Ollama          │
│ (1.2s) 👍 👎  │ (0.8s) 👍 👎  │ (2.1s) 👍 👎    │
│               │               │                 │
│ QuickSort is  │ MergeSort is  │ It depends on   │
│ generally...  │ preferred...  │ data size...    │
└───────────────┴───────────────┴─────────────────┘
```

#### API Specification

```typescript
// New endpoint: POST /api/chat/parallel
interface ParallelRequest {
  workspace: string;
  session?: string;
  prompt: string;
  ais: AIProvider[];  // 2-6 AIs
  timeout?: number;   // Default 60000ms
}

interface ParallelResponse {
  success: true;
  parallelSessionId: string;
  taskIds: Array<{
    ai: AIProvider;
    taskId: string;
  }>;
}

// WebSocket events
event: parallel_response
data: {
  parallelSessionId: string;
  ai: "gemini",
  content: "QuickSort is...",
  timestamp: 1732734000000,
  duration: 1200,
  status: "completed"
}
```

#### Database Schema
```sql
CREATE TABLE parallel_sessions (
  parallel_session_id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL,
  prompt TEXT NOT NULL,
  selected_ais JSONB NOT NULL,  -- ["gemini", "codex"]
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE parallel_responses (
  response_id TEXT PRIMARY KEY,
  parallel_session_id TEXT REFERENCES parallel_sessions(parallel_session_id),
  ai TEXT NOT NULL,
  content TEXT,
  duration_ms INTEGER,
  status TEXT,
  created_at TIMESTAMP DEFAULT NOW()
);
```

#### Implementation Notes
- **Existing**: Partially implemented in `ChatSidebar` (broadcast mode)
- **Enhancement**: Add side-by-side view, voting system, timing comparison
- **Priority**: High (core collaboration feature)

---

### Mode 3: Discussion Mode

**Concept**: AI agents debate/discuss a topic, with system orchestrating turn-taking.

#### Features
- Turn-based conversation flow
- Moderator role (system or user)
- Discussion topic/question
- AI role assignment (proponent, opponent, neutral)
- Round management
- Discussion summary generation

#### User Flow
```
User → Set Topic → Assign Roles → Start Discussion → AIs Take Turns → User Moderates → Generate Summary
```

#### State Model
```typescript
interface DiscussionState {
  topic: string;
  participants: Array<{
    ai: AIProvider;
    role: 'proponent' | 'opponent' | 'neutral' | 'moderator';
  }>;
  currentTurn: number;
  maxRounds: number;
  turnOrder: AIProvider[];
  messages: Array<{
    round: number;
    ai: AIProvider;
    role: string;
    content: string;
    timestamp: number;
  }>;
  status: 'setup' | 'active' | 'concluded' | 'summarizing';
  summary?: string;
}
```

#### UI Layout
```
┌─────────────────────────────────────────────────┐
│ Discussion: "Should we use TypeScript or JS?"   │
│ Round: 2/5                         [Conclude]   │
├─────────────────────────────────────────────────┤
│ Participants:                                   │
│  🔵 Gemini (Proponent - TypeScript)             │
│  🔴 Codex (Opponent - JavaScript)               │
│  ⚪ Ollama (Neutral Moderator)                  │
├─────────────────────────────────────────────────┤
│ Timeline:                                       │
│ R1 - Gemini: "TypeScript provides type safety" │
│ R1 - Codex: "JS has wider ecosystem support"   │
│ R1 - Ollama: "Both have merits, let's discuss"│
│ R2 - Gemini: [Current Turn - Loading...]       │
├─────────────────────────────────────────────────┤
│ Moderator Controls:                             │
│ [Next Turn] [Skip Round] [Add Comment]         │
└─────────────────────────────────────────────────┘
```

#### API Specification

```typescript
// POST /api/chat/discussion
interface DiscussionRequest {
  workspace: string;
  topic: string;
  participants: Array<{
    ai: AIProvider;
    role: 'proponent' | 'opponent' | 'neutral' | 'moderator';
  }>;
  maxRounds: number;  // Default 3
  turnDurationLimit?: number;  // Default 60000ms
}

interface DiscussionResponse {
  success: true;
  discussionId: string;
  turnOrder: AIProvider[];
}

// WebSocket events
event: discussion_turn
data: {
  discussionId: string;
  round: 2,
  ai: "gemini",
  role: "proponent",
  content: "TypeScript provides...",
  timestamp: 1732734000000
}

event: discussion_concluded
data: {
  discussionId: string;
  totalRounds: 5,
  summary: "The discussion explored...",
  timestamp: 1732734500000
}
```

#### Turn Management Algorithm
```typescript
class DiscussionOrchestrator {
  async nextTurn(discussionId: string): Promise<void> {
    const discussion = await getDiscussion(discussionId);

    // Check if max rounds reached
    if (discussion.currentRound >= discussion.maxRounds) {
      await concludeDiscussion(discussionId);
      return;
    }

    // Get next AI in turn order
    const nextAI = discussion.turnOrder[discussion.currentTurn % discussion.turnOrder.length];

    // Build context from previous messages
    const context = buildDiscussionContext(discussion);

    // Submit task to AI
    const prompt = `
      You are ${nextAI} participating in a discussion.
      Topic: ${discussion.topic}
      Your role: ${getRole(nextAI, discussion)}
      Previous arguments: ${context}

      Provide your perspective in 2-3 sentences.
    `;

    await submitTask(nextAI, prompt, discussionId);

    // Advance turn counter
    discussion.currentTurn++;
    await saveDiscussion(discussion);
  }

  async concludeDiscussion(discussionId: string): Promise<void> {
    const discussion = await getDiscussion(discussionId);

    // Generate summary using neutral moderator
    const moderator = discussion.participants.find(p => p.role === 'moderator')?.ai || 'gemini';
    const summaryPrompt = `
      Summarize the following discussion:
      Topic: ${discussion.topic}
      Messages: ${JSON.stringify(discussion.messages)}

      Provide:
      1. Key arguments from each side
      2. Points of agreement/disagreement
      3. Suggested resolution
    `;

    const summary = await submitTask(moderator, summaryPrompt);
    discussion.summary = summary;
    discussion.status = 'concluded';

    await saveDiscussion(discussion);
    await emitEvent('discussion_concluded', discussion);
  }
}
```

#### Implementation Notes
- **Existing**: Partially implemented in `ChatSidebar` (discussion mode flag)
- **Enhancement**: Add turn orchestration, role assignment, summary generation
- **Priority**: High (unique feature)

---

### Mode 4: Consensus Mode

**Concept**: Multiple AIs collaborate to reach agreement on a solution through voting and iteration.

#### Features
- Multi-round voting
- Solution proposal system
- Consensus threshold (e.g., 75% agreement)
- Refinement iterations
- Final consensus document

#### User Flow
```
User → Pose Problem → AIs Propose Solutions → Vote on Solutions → Refine → Reach Consensus → Generate Final Solution
```

#### State Model
```typescript
interface ConsensusState {
  problem: string;
  participants: AIProvider[];
  rounds: Array<{
    roundNumber: number;
    proposals: Array<{
      ai: AIProvider;
      solution: string;
      votes: Map<AIProvider, 'agree' | 'disagree' | 'abstain'>;
      score: number;  // Percentage of agree votes
    }>;
    winner?: {
      ai: AIProvider;
      solution: string;
      score: number;
    };
  }>;
  consensusThreshold: number;  // Default 0.75 (75%)
  maxRounds: number;  // Default 5
  status: 'proposing' | 'voting' | 'refining' | 'consensus' | 'no_consensus';
  finalSolution?: string;
}
```

#### UI Layout
```
┌─────────────────────────────────────────────────┐
│ Consensus Building: "Best caching strategy"     │
│ Round: 3/5 | Threshold: 75% | Status: Voting    │
├─────────────────────────────────────────────────┤
│ Proposals:                                      │
│                                                 │
│ 1. Gemini - Redis with TTL                     │
│    Votes: ✓ Codex, ✓ Ollama, ✗ Claude (67%)   │
│    [View Details]                               │
│                                                 │
│ 2. Codex - LRU Cache + Database                │
│    Votes: ✓ Gemini, ✗ Ollama, ✓ Claude (67%)  │
│    [View Details]                               │
│                                                 │
│ 3. Ollama - Multi-tier caching                 │
│    Votes: ✓ Gemini, ✓ Codex, ✓ Claude (100%)  │
│    [View Details] [✓ Consensus Reached!]       │
├─────────────────────────────────────────────────┤
│ Actions:                                        │
│ [Request Refinement] [Accept Consensus]        │
└─────────────────────────────────────────────────┘
```

#### API Specification

```typescript
// POST /api/chat/consensus
interface ConsensusRequest {
  workspace: string;
  problem: string;
  participants: AIProvider[];  // 3-6 AIs
  consensusThreshold?: number;  // Default 0.75
  maxRounds?: number;  // Default 5
}

interface ConsensusResponse {
  success: true;
  consensusId: string;
  roundNumber: 1;
  status: 'proposing';
}

// WebSocket events
event: consensus_proposal
data: {
  consensusId: string;
  round: 1,
  ai: "gemini",
  solution: "Use Redis with TTL",
  rationale: "Redis provides fast access..."
}

event: consensus_vote
data: {
  consensusId: string;
  round: 1,
  voter: "codex",
  proposalAI: "gemini",
  vote: "agree",
  reason: "Redis is proven and scalable"
}

event: consensus_reached
data: {
  consensusId: string;
  round: 3,
  winningSolution: {
    ai: "ollama",
    solution: "Multi-tier caching",
    score: 100,
    votes: {...}
  }
}
```

#### Consensus Algorithm
```typescript
class ConsensusOrchestrator {
  async runRound(consensusId: string): Promise<void> {
    const consensus = await getConsensus(consensusId);
    const round = consensus.rounds[consensus.rounds.length - 1];

    // Phase 1: Proposal
    if (round.proposals.length < consensus.participants.length) {
      await collectProposals(consensusId);
      return;
    }

    // Phase 2: Voting
    if (!allVotesCast(round)) {
      await collectVotes(consensusId);
      return;
    }

    // Phase 3: Check consensus
    const topProposal = round.proposals.reduce((max, p) =>
      p.score > max.score ? p : max
    );

    if (topProposal.score >= consensus.consensusThreshold) {
      // Consensus reached!
      consensus.status = 'consensus';
      consensus.finalSolution = topProposal.solution;
      await emitEvent('consensus_reached', {
        consensusId,
        round: consensus.rounds.length,
        winningSolution: topProposal
      });
      return;
    }

    // Phase 4: Refine or continue
    if (consensus.rounds.length >= consensus.maxRounds) {
      consensus.status = 'no_consensus';
      await emitEvent('consensus_failed', { consensusId });
      return;
    }

    // Start new round with refinement
    await startRefinementRound(consensusId, topProposal);
  }

  async collectProposals(consensusId: string): Promise<void> {
    const consensus = await getConsensus(consensusId);
    const round = consensus.rounds[consensus.rounds.length - 1];

    for (const ai of consensus.participants) {
      if (round.proposals.some(p => p.ai === ai)) continue;

      const prompt = `
        Problem: ${consensus.problem}
        Previous rounds: ${JSON.stringify(consensus.rounds.slice(0, -1))}

        Propose a solution in 2-3 sentences with clear rationale.
      `;

      const solution = await submitTask(ai, prompt);
      round.proposals.push({ ai, solution, votes: new Map(), score: 0 });
      await emitEvent('consensus_proposal', { consensusId, ai, solution });
    }
  }

  async collectVotes(consensusId: string): Promise<void> {
    const consensus = await getConsensus(consensusId);
    const round = consensus.rounds[consensus.rounds.length - 1];

    for (const voter of consensus.participants) {
      for (const proposal of round.proposals) {
        if (proposal.ai === voter) continue;  // Can't vote for own proposal
        if (proposal.votes.has(voter)) continue;

        const votePrompt = `
          Problem: ${consensus.problem}
          Proposed solution by ${proposal.ai}: ${proposal.solution}

          Vote: agree, disagree, or abstain. Provide brief reason.
        `;

        const voteResult = await submitTask(voter, votePrompt);
        const vote = parseVote(voteResult);

        proposal.votes.set(voter, vote);
        await emitEvent('consensus_vote', {
          consensusId,
          voter,
          proposalAI: proposal.ai,
          vote
        });
      }

      // Calculate scores
      proposal.score = calculateScore(proposal.votes);
    }
  }
}

function calculateScore(votes: Map<AIProvider, Vote>): number {
  const total = votes.size;
  const agrees = Array.from(votes.values()).filter(v => v === 'agree').length;
  return (agrees / total) * 100;
}
```

#### Implementation Notes
- **Existing**: Not implemented
- **Enhancement**: Full new feature
- **Priority**: Medium (advanced collaboration)

---

### Mode 5: Delegation Mode

**Concept**: Distribute tasks across AIs based on availability, expertise, and load.

#### Features
- Task delegation workflow
- AI capability matching
- Queue-aware routing
- Delegation approval/rejection
- Progress tracking
- Load balancing

#### User Flow
```
User → Create Task → System Suggests AI → Delegate → AI Accepts/Rejects → Task Executes → Results Returned
```

#### State Model
```typescript
interface DelegationState {
  tasks: Array<{
    taskId: string;
    description: string;
    fromAI: AIProvider;
    toAI: AIProvider | 'auto';
    status: 'pending' | 'accepted' | 'rejected' | 'completed' | 'failed';
    reason: string;
    priority: 'low' | 'medium' | 'high' | 'urgent';
    createdAt: number;
    acceptedAt?: number;
    completedAt?: number;
  }>;
  suggestions: Map<string, AIProvider[]>;  // taskId → recommended AIs
}
```

#### UI Layout
```
┌─────────────────────────────────────────────────┐
│ Task Delegation                                 │
├─────────────────────────────────────────────────┤
│ Create Delegation:                              │
│  Task ID: [task_789]                            │
│  From: [Gemini ▼]                               │
│  To: [Auto-Select ▼] (Suggested: Codex, Ollama)│
│  Priority: [Medium ▼]                           │
│  Reason: [Gemini is overloaded]                │
│  [Delegate]                                     │
├─────────────────────────────────────────────────┤
│ Pending Delegations:                            │
│                                                 │
│ 🔴 URGENT - task_789                            │
│ Gemini → Codex | "Overloaded (queue: 15)"      │
│ Task: "Analyze log file for errors"            │
│ [Accept] [Reject]                               │
│                                                 │
│ 🟡 HIGH - task_654                              │
│ Ollama → Gemini | "Better suited for NLP"      │
│ Task: "Sentiment analysis of reviews"          │
│ Status: ✓ Accepted 2m ago                      │
└─────────────────────────────────────────────────┘
```

#### API Specification

```typescript
// POST /api/delegations
interface DelegationRequest {
  taskId: string;
  fromAI: AIProvider;
  toAI: AIProvider | 'auto';  // Auto-select based on load/capability
  reason: string;
  priority: 'low' | 'medium' | 'high' | 'urgent';
  taskDescription?: string;
  workspace?: string;
}

interface DelegationResponse {
  success: true;
  delegationId: string;
  suggestedAIs?: AIProvider[];  // If toAI = 'auto'
  selectedAI: AIProvider;
}

// POST /api/delegations/:id/accept
interface AcceptDelegationRequest {
  aiName: AIProvider;
  estimatedCompletionTime?: number;
}

// POST /api/delegations/:id/reject
interface RejectDelegationRequest {
  aiName: AIProvider;
  rejectionReason: string;
}
```

#### Auto-Selection Algorithm
```typescript
class DelegationRouter {
  async selectBestAI(
    task: string,
    excludeAI: AIProvider,
    priority: Priority
  ): Promise<AIProvider> {
    const candidates = await getAvailableAIs();
    const scored = await Promise.all(
      candidates
        .filter(ai => ai !== excludeAI)
        .map(async ai => ({
          ai,
          score: await calculateFitnessScore(ai, task, priority)
        }))
    );

    scored.sort((a, b) => b.score - a.score);
    return scored[0].ai;
  }

  async calculateFitnessScore(
    ai: AIProvider,
    task: string,
    priority: Priority
  ): Promise<number> {
    let score = 100;

    // Factor 1: Queue length (lower is better)
    const queueLength = await getQueueLength(ai);
    score -= queueLength * 5;

    // Factor 2: Rate limit status
    const isRateLimited = await checkRateLimit(ai);
    if (isRateLimited) score -= 50;

    // Factor 3: Task type matching (NLP, code, general)
    const taskType = classifyTask(task);
    const expertiseScore = getExpertiseScore(ai, taskType);
    score += expertiseScore;

    // Factor 4: Recent success rate
    const successRate = await getRecentSuccessRate(ai);
    score += successRate * 20;

    // Factor 5: Priority boost
    if (priority === 'urgent') {
      // Prefer least loaded AI for urgent tasks
      score += (10 - queueLength) * 2;
    }

    return Math.max(0, score);
  }

  getExpertiseScore(ai: AIProvider, taskType: TaskType): number {
    const expertise = {
      gemini: { nlp: 30, code: 20, general: 25 },
      codex: { nlp: 15, code: 35, general: 20 },
      ollama: { nlp: 25, code: 25, general: 30 },
      'claude-code': { nlp: 20, code: 30, general: 25 },
      copilot: { nlp: 10, code: 30, general: 15 },
      'cursor-agent': { nlp: 15, code: 25, general: 20 }
    };

    return expertise[ai]?.[taskType] || 0;
  }
}
```

#### Implementation Notes
- **Existing**: Fully implemented in `TaskDelegationPanel`
- **Enhancement**: Add auto-selection, expertise matching
- **Priority**: Low (already functional)

---

## Component Architecture

### Unified Chat Interface

```typescript
// src/components/UnifiedChatInterface.tsx

interface UnifiedChatInterfaceProps {
  initialMode?: ChatMode;
  workspaceId?: string;
  sessionId?: string;
}

type ChatMode = 'individual' | 'parallel' | 'discussion' | 'consensus' | 'delegation';

export function UnifiedChatInterface({
  initialMode = 'individual',
  workspaceId = 'default',
  sessionId
}: UnifiedChatInterfaceProps) {
  const [mode, setMode] = useState<ChatMode>(initialMode);

  return (
    <div className="unified-chat-container">
      <ChatModeSelector
        currentMode={mode}
        onModeChange={setMode}
      />

      <div className="chat-content">
        {mode === 'individual' && <IndividualChat />}
        {mode === 'parallel' && <ParallelChat />}
        {mode === 'discussion' && <DiscussionChat />}
        {mode === 'consensus' && <ConsensusChat />}
        {mode === 'delegation' && <DelegationChat />}
      </div>
    </div>
  );
}
```

### Component Hierarchy

```
UnifiedChatInterface
├── ChatModeSelector
│   └── ModeButton (x5)
├── IndividualChat
│   ├── AISelector
│   ├── MessageThread
│   │   ├── MessageBubble (user)
│   │   └── MessageBubble (assistant)
│   └── ChatInput
│       ├── FileAttachment
│       └── SendButton
├── ParallelChat
│   ├── AIMultiSelector
│   ├── PromptInput
│   └── ResponseGrid
│       └── AIResponseCard (x N)
│           ├── ResponseContent
│           ├── TimingMetrics
│           └── VoteButtons
├── DiscussionChat
│   ├── TopicInput
│   ├── RoleAssigner
│   ├── DiscussionTimeline
│   │   └── TurnMessage (x N)
│   └── ModeratorControls
├── ConsensusChat
│   ├── ProblemInput
│   ├── ParticipantSelector
│   ├── ProposalList
│   │   └── ProposalCard (x N)
│   │       ├── SolutionText
│   │       ├── VoteBreakdown
│   │       └── VoteButton
│   └── ConsensusStatus
└── DelegationChat
    ├── DelegationForm
    ├── PendingDelegationList
    │   └── DelegationCard (x N)
    │       ├── TaskDetails
    │       └── ActionButtons
    └── DelegationHistory
```

### Shared Components

#### ChatModeSelector
```typescript
interface ChatModeSelectorProps {
  currentMode: ChatMode;
  onModeChange: (mode: ChatMode) => void;
}

export function ChatModeSelector({ currentMode, onModeChange }: ChatModeSelectorProps) {
  const modes = [
    { id: 'individual', label: 'Individual', icon: User, color: 'blue' },
    { id: 'parallel', label: 'Parallel', icon: Grid, color: 'green' },
    { id: 'discussion', label: 'Discussion', icon: MessageCircle, color: 'purple' },
    { id: 'consensus', label: 'Consensus', icon: Vote, color: 'orange' },
    { id: 'delegation', label: 'Delegation', icon: Share2, color: 'pink' }
  ];

  return (
    <div className="flex gap-2 p-3 border-b">
      {modes.map(mode => (
        <button
          key={mode.id}
          onClick={() => onModeChange(mode.id as ChatMode)}
          className={`mode-button ${currentMode === mode.id ? 'active' : ''}`}
        >
          <mode.icon className="h-4 w-4" />
          {mode.label}
        </button>
      ))}
    </div>
  );
}
```

#### MessageThread
```typescript
interface MessageThreadProps {
  messages: ChatMessage[];
  isLoading?: boolean;
  streamingChunks?: string[];
}

export function MessageThread({ messages, isLoading, streamingChunks }: MessageThreadProps) {
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, streamingChunks]);

  return (
    <div className="message-thread">
      {messages.map(msg => (
        <MessageBubble key={msg.id} message={msg} />
      ))}

      {isLoading && streamingChunks && (
        <StreamingMessage chunks={streamingChunks} />
      )}

      <div ref={messagesEndRef} />
    </div>
  );
}
```

#### AIResponseCard (for Parallel mode)
```typescript
interface AIResponseCardProps {
  ai: AIProvider;
  response: {
    content: string;
    timestamp: number;
    duration: number;
    status: 'pending' | 'completed' | 'failed';
  };
  onVote: (vote: 'up' | 'down') => void;
}

export function AIResponseCard({ ai, response, onVote }: AIResponseCardProps) {
  return (
    <div className="ai-response-card">
      <div className="card-header">
        <AIBadge ai={ai} />
        <TimingBadge duration={response.duration} />
      </div>

      <div className="card-content">
        {response.status === 'pending' && <LoadingSpinner />}
        {response.status === 'completed' && (
          <ResponseContent content={response.content} />
        )}
        {response.status === 'failed' && <ErrorMessage />}
      </div>

      <div className="card-footer">
        <button onClick={() => onVote('up')}>👍</button>
        <button onClick={() => onVote('down')}>👎</button>
      </div>
    </div>
  );
}
```

---

## API Specifications

### Unified Endpoint Structure

```
/api/chat/
├── messages              # Individual mode
├── parallel              # Parallel mode (NEW)
├── discussion            # Discussion mode (NEW)
├── consensus             # Consensus mode (NEW)
├── delegations           # Delegation mode (existing)
├── stream                # SSE stream for all modes
└── sessions              # Session management
```

### Request/Response Schemas

#### Individual Mode
```typescript
// POST /api/chat/messages
{
  workspace: string;
  session?: string;
  content: string;
  ai: AIProvider;
}

// Response (via SSE)
{
  type: 'message';
  message: {
    id: string;
    role: 'assistant';
    content: string;
    ai: string;
    timestamp: number;
  };
}
```

#### Parallel Mode
```typescript
// POST /api/chat/parallel
{
  workspace: string;
  session?: string;
  prompt: string;
  ais: AIProvider[];
  timeout?: number;
}

// Response
{
  success: true;
  parallelSessionId: string;
  taskIds: Array<{ ai: string; taskId: string }>;
}

// SSE updates
{
  type: 'parallel_response';
  parallelSessionId: string;
  ai: string;
  content: string;
  duration: number;
  timestamp: number;
}
```

#### Discussion Mode
```typescript
// POST /api/chat/discussion
{
  workspace: string;
  topic: string;
  participants: Array<{
    ai: AIProvider;
    role: 'proponent' | 'opponent' | 'neutral' | 'moderator';
  }>;
  maxRounds?: number;
}

// Response
{
  success: true;
  discussionId: string;
  turnOrder: AIProvider[];
}

// SSE updates
{
  type: 'discussion_turn';
  discussionId: string;
  round: number;
  ai: string;
  content: string;
  timestamp: number;
}
```

#### Consensus Mode
```typescript
// POST /api/chat/consensus
{
  workspace: string;
  problem: string;
  participants: AIProvider[];
  consensusThreshold?: number;
  maxRounds?: number;
}

// Response
{
  success: true;
  consensusId: string;
  status: 'proposing';
}

// SSE updates
{
  type: 'consensus_proposal' | 'consensus_vote' | 'consensus_reached';
  consensusId: string;
  // ... mode-specific fields
}
```

---

## WebSocket Events

### Event Types

```typescript
type ChatEvent =
  | 'connected'
  | 'message'              // Individual mode
  | 'parallel_response'    // Parallel mode
  | 'discussion_turn'      // Discussion mode
  | 'discussion_concluded'
  | 'consensus_proposal'   // Consensus mode
  | 'consensus_vote'
  | 'consensus_reached'
  | 'delegation_created'   // Delegation mode
  | 'delegation_accepted'
  | 'delegation_rejected'
  | 'task_progress'        // Generic progress
  | 'error';
```

### SSE Stream Format

```
event: message
data: {"type":"message","message":{...}}

event: parallel_response
data: {"type":"parallel_response","parallelSessionId":"...","ai":"gemini",...}

event: discussion_turn
data: {"type":"discussion_turn","discussionId":"...","round":2,...}

event: consensus_reached
data: {"type":"consensus_reached","consensusId":"...","winningSolution":{...}}
```

### Client-Side Event Handling

```typescript
// src/hooks/useChatEvents.ts

export function useChatEvents(workspaceId: string, mode: ChatMode) {
  const [events, setEvents] = useState<ChatEvent[]>([]);

  useEffect(() => {
    const eventSource = new EventSource(`/api/chat/stream?workspace=${workspaceId}`);

    eventSource.onmessage = (event) => {
      const data = JSON.parse(event.data);

      // Filter events by mode
      if (isRelevantEvent(data.type, mode)) {
        setEvents(prev => [...prev, data]);
      }
    };

    return () => eventSource.close();
  }, [workspaceId, mode]);

  return events;
}

function isRelevantEvent(eventType: string, mode: ChatMode): boolean {
  const eventModeMap = {
    individual: ['message', 'task_progress'],
    parallel: ['parallel_response'],
    discussion: ['discussion_turn', 'discussion_concluded'],
    consensus: ['consensus_proposal', 'consensus_vote', 'consensus_reached'],
    delegation: ['delegation_created', 'delegation_accepted', 'delegation_rejected']
  };

  return eventModeMap[mode].includes(eventType);
}
```

---

## State Management

### React Query Integration

```typescript
// src/hooks/useChat.ts

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

export function useIndividualChat(sessionId: string) {
  const queryClient = useQueryClient();

  // Fetch messages
  const { data: messages } = useQuery({
    queryKey: ['chat', 'messages', sessionId],
    queryFn: () => fetchMessages(sessionId)
  });

  // Send message mutation
  const sendMessage = useMutation({
    mutationFn: (message: MessageInput) => postMessage(message),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['chat', 'messages', sessionId] });
    }
  });

  return { messages, sendMessage };
}

export function useParallelChat() {
  const [responses, setResponses] = useState<Map<AIProvider, Response>>(new Map());

  const startParallelSession = useMutation({
    mutationFn: (request: ParallelRequest) => postParallelSession(request),
    onSuccess: (data) => {
      // Initialize response map
      const map = new Map();
      data.taskIds.forEach(({ ai }) => {
        map.set(ai, { status: 'pending' });
      });
      setResponses(map);
    }
  });

  // Listen to SSE for responses
  useChatEvents('parallel_response', (event) => {
    setResponses(prev => {
      const next = new Map(prev);
      next.set(event.ai, {
        content: event.content,
        duration: event.duration,
        status: 'completed'
      });
      return next;
    });
  });

  return { responses, startParallelSession };
}
```

### State Persistence

```typescript
// src/stores/chatStore.ts

interface ChatStore {
  sessions: Map<string, ChatSession>;
  currentMode: ChatMode;
  activeSessionId: string | null;

  // Actions
  setMode: (mode: ChatMode) => void;
  createSession: (mode: ChatMode) => string;
  loadSession: (sessionId: string) => void;
  saveSession: (sessionId: string) => void;
}

export const useChatStore = create<ChatStore>((set, get) => ({
  sessions: new Map(),
  currentMode: 'individual',
  activeSessionId: null,

  setMode: (mode) => {
    set({ currentMode: mode });
    localStorage.setItem('chatMode', mode);
  },

  createSession: (mode) => {
    const sessionId = `session_${Date.now()}`;
    const session: ChatSession = {
      id: sessionId,
      mode,
      createdAt: Date.now(),
      messages: []
    };

    set((state) => ({
      sessions: new Map(state.sessions).set(sessionId, session),
      activeSessionId: sessionId
    }));

    return sessionId;
  },

  loadSession: (sessionId) => {
    const stored = localStorage.getItem(`session_${sessionId}`);
    if (stored) {
      const session = JSON.parse(stored);
      set((state) => ({
        sessions: new Map(state.sessions).set(sessionId, session),
        activeSessionId: sessionId
      }));
    }
  },

  saveSession: (sessionId) => {
    const session = get().sessions.get(sessionId);
    if (session) {
      localStorage.setItem(`session_${sessionId}`, JSON.stringify(session));
    }
  }
}));
```

---

## Implementation Roadmap

### Phase 1: Foundation (Week 1-2)
**Goal**: Consolidate existing chat implementations

- [ ] Create `UnifiedChatInterface` component
- [ ] Migrate `NCOIntegratedChat` → `IndividualChat`
- [ ] Migrate `ChatSidebar` → `IndividualChat` (preserve all features)
- [ ] Implement `ChatModeSelector`
- [ ] Setup mode-based routing
- [ ] Create shared `MessageThread` component
- [ ] Setup React Query infrastructure

**Deliverables**:
- Individual mode fully functional
- Mode selector working
- No feature regression from existing chat

### Phase 2: Parallel Mode (Week 3)
**Goal**: Implement parallel AI requests

- [ ] Create `ParallelChat` component
- [ ] Implement `AIMultiSelector` (2-6 AIs)
- [ ] Create `ResponseGrid` layout
- [ ] Build `AIResponseCard` with voting
- [ ] Add backend endpoint: `POST /api/chat/parallel`
- [ ] Implement parallel task dispatch
- [ ] Add SSE event: `parallel_response`
- [ ] Create timing/performance metrics
- [ ] Implement vote aggregation

**Deliverables**:
- Parallel mode operational
- Side-by-side response comparison
- Voting system functional

### Phase 3: Discussion Mode (Week 4-5)
**Goal**: Enable AI-to-AI debates

- [ ] Create `DiscussionChat` component
- [ ] Implement `RoleAssigner` UI
- [ ] Build `DiscussionTimeline` component
- [ ] Create turn orchestration backend
- [ ] Add backend endpoint: `POST /api/chat/discussion`
- [ ] Implement round management
- [ ] Add SSE events: `discussion_turn`, `discussion_concluded`
- [ ] Create discussion summary generator
- [ ] Implement moderator controls

**Deliverables**:
- Discussion mode operational
- Turn-based conversation flow
- Role assignment working
- Summary generation functional

### Phase 4: Consensus Mode (Week 6-7)
**Goal**: Build consensus-building system

- [ ] Create `ConsensusChat` component
- [ ] Implement `ProposalList` and `ProposalCard`
- [ ] Build voting UI
- [ ] Create consensus algorithm backend
- [ ] Add backend endpoint: `POST /api/chat/consensus`
- [ ] Implement proposal collection
- [ ] Implement vote collection
- [ ] Add SSE events: `consensus_proposal`, `consensus_vote`, `consensus_reached`
- [ ] Create consensus threshold logic
- [ ] Implement refinement rounds

**Deliverables**:
- Consensus mode operational
- Voting mechanism working
- Consensus detection functional
- Refinement iterations working

### Phase 5: Delegation Enhancement (Week 8)
**Goal**: Improve existing delegation mode

- [ ] Migrate `TaskDelegationPanel` → `DelegationChat`
- [ ] Implement auto-AI selection algorithm
- [ ] Add expertise matching
- [ ] Create load balancing logic
- [ ] Enhance delegation UI
- [ ] Add delegation analytics
- [ ] Implement delegation history

**Deliverables**:
- Delegation mode enhanced
- Auto-selection working
- Load balancing functional

### Phase 6: Polish & Optimization (Week 9-10)
**Goal**: Production-ready release

- [ ] Performance optimization
  - [ ] Message virtualization (react-window)
  - [ ] SSE connection pooling
  - [ ] Response caching
- [ ] UI/UX improvements
  - [ ] Dark mode support
  - [ ] Responsive design
  - [ ] Accessibility (ARIA labels)
- [ ] Testing
  - [ ] Unit tests (Vitest)
  - [ ] Integration tests (Playwright)
  - [ ] E2E tests for each mode
- [ ] Documentation
  - [ ] User guide for each mode
  - [ ] API documentation
  - [ ] Developer guide
- [ ] Deployment
  - [ ] Build optimization
  - [ ] Production config
  - [ ] Monitoring setup

**Deliverables**:
- All modes production-ready
- Full test coverage (>80%)
- Complete documentation
- Performance benchmarks

### Timeline Summary

```
Week 1-2:  Foundation (Individual Mode)
Week 3:    Parallel Mode
Week 4-5:  Discussion Mode
Week 6-7:  Consensus Mode
Week 8:    Delegation Enhancement
Week 9-10: Polish & Release

Total: 10 weeks
```

### Success Metrics

| Metric | Target |
|--------|--------|
| Mode Coverage | 5/5 modes functional |
| Test Coverage | >80% |
| Response Time (Individual) | <500ms avg |
| Parallel Response Time | <2s for 4 AIs |
| Discussion Rounds | <60s per round |
| Consensus Convergence | <5 rounds avg |
| Delegation Accuracy | >90% correct AI selection |
| User Satisfaction | >4.5/5 rating |

---

## Appendix

### Technology Stack Summary

| Layer | Technology | Purpose |
|-------|-----------|---------|
| Frontend | React 18 + TypeScript | UI framework |
| State | React Query + Zustand | Server/client state |
| Real-time | SSE + WebSocket | Live updates |
| Styling | Tailwind CSS | Utility-first CSS |
| Icons | Lucide React | Icon library |
| HTTP | Fetch API | HTTP requests |
| Build | Vite | Build tool |
| Backend | NCO v2.0 API | AI orchestration |
| Database | Redis + PostgreSQL | State persistence |

### File Structure

```
src/
├── components/
│   ├── chat/
│   │   ├── UnifiedChatInterface.tsx      # Main interface
│   │   ├── ChatModeSelector.tsx          # Mode switcher
│   │   ├── IndividualChat.tsx            # Mode 1
│   │   ├── ParallelChat.tsx              # Mode 2
│   │   ├── DiscussionChat.tsx            # Mode 3
│   │   ├── ConsensusChat.tsx             # Mode 4
│   │   ├── DelegationChat.tsx            # Mode 5
│   │   ├── MessageThread.tsx             # Shared
│   │   ├── MessageBubble.tsx             # Shared
│   │   ├── ChatInput.tsx                 # Shared
│   │   ├── AISelector.tsx                # Shared
│   │   ├── AIMultiSelector.tsx           # Parallel mode
│   │   ├── ResponseGrid.tsx              # Parallel mode
│   │   ├── AIResponseCard.tsx            # Parallel mode
│   │   ├── RoleAssigner.tsx              # Discussion mode
│   │   ├── DiscussionTimeline.tsx        # Discussion mode
│   │   ├── ProposalList.tsx              # Consensus mode
│   │   ├── ProposalCard.tsx              # Consensus mode
│   │   └── DelegationForm.tsx            # Delegation mode
│   └── ...
├── hooks/
│   ├── useChat.ts                        # Generic chat hook
│   ├── useIndividualChat.ts              # Mode 1 hook
│   ├── useParallelChat.ts                # Mode 2 hook
│   ├── useDiscussionChat.ts              # Mode 3 hook
│   ├── useConsensusChat.ts               # Mode 4 hook
│   ├── useDelegationChat.ts              # Mode 5 hook
│   ├── useChatEvents.ts                  # SSE event handler
│   └── useNCOTask.ts                     # Existing
├── lib/
│   ├── api/
│   │   ├── chat.ts                       # Chat API client
│   │   ├── parallel.ts                   # Parallel API
│   │   ├── discussion.ts                 # Discussion API
│   │   ├── consensus.ts                  # Consensus API
│   │   └── delegation.ts                 # Delegation API
│   ├── nco-client.ts                     # Existing
│   └── nco-websocket.ts                  # Existing
├── stores/
│   └── chatStore.ts                      # Zustand store
├── types/
│   └── chat.ts                           # Chat type definitions
└── ...
```

### Migration Strategy

**Preserve Existing Functionality**:
1. Keep `ChatSidebar.tsx` as-is initially
2. Build `UnifiedChatInterface` in parallel
3. Gradual migration route-by-route
4. Feature flag for new interface
5. A/B testing period
6. Full cutover after stability

**Backward Compatibility**:
- All existing API endpoints remain unchanged
- SSE format stays compatible
- Session data structure preserved
- No breaking changes to `useNCOTask`

---

## Conclusion

This design provides a comprehensive blueprint for implementing a unified chat system with 5 distinct collaboration modes. The architecture balances:

1. **User Experience**: Intuitive mode switching, consistent UI patterns
2. **Developer Experience**: Reusable components, clear separation of concerns
3. **Performance**: Optimized real-time updates, efficient state management
4. **Scalability**: Redis-backed state, horizontal scaling ready
5. **Maintainability**: TypeScript, comprehensive testing, clear documentation

The phased roadmap ensures incremental delivery with minimal risk. Each mode builds on previous work, with Individual mode as the foundation and advanced modes (Discussion, Consensus) as progressive enhancements.

**Next Steps**:
1. Review and approve this design
2. Set up development environment
3. Begin Phase 1 implementation
4. Establish CI/CD pipeline
5. Create project tracking board

**Estimated Effort**: 10 weeks (2 developers)
**Risk Level**: Medium (well-defined requirements, existing infrastructure)
**Priority**: High (core collaboration feature)

---

**Document Status**: ✅ Design Complete - Ready for Implementation
**Author**: Claude Code
**Last Updated**: 2025-11-27
