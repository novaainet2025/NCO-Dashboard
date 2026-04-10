# NCO Dashboard - Real-time AI Discussion Platform

**Multi-AI Collaboration with Live Streaming Conversations**

---

## 🎯 Overview

NCO (Neural CLI Orchestrator) Dashboard is a **real-time AI discussion platform** that enables multiple AI providers to collaborate in live, streaming conversations.

## Key Features

🚀 **Real-time First** - All AI interactions use WebSocket streaming by default
💬 **Live Discussion** - Multiple AIs discuss and intervene in real-time
🎯 **Smart Analysis** - Real-time sentiment and topic tracking
⚡ **Instant Response** - Token-by-token streaming, no waiting
🤖 **9 AI Providers** - claude-code, opencode, gemini, codex, aider, cursor-agent, copilot, ollama, gemini-api
🔄 **Parallel Execution** - Run multiple AIs simultaneously
🎭 **Consensus Mode** - AIs reach agreement through discussion
📊 **Live Analytics** - Real-time performance and sentiment monitoring

This project is **headless-first**: it contains **zero backend logic** (no Redis, no Bash scripts, no Express server). All AI orchestration happens in the NCO engine (`/opt/neural-cli-orchestrator` on WSL).

---

## ✅ Kanban Usage (All AIs)

Kanban usage rules apply to all AI providers.

Checklist:
- [ ] statuses: `pending`, `in_progress`, `blocked`, `completed`
- [ ] fix errors before retry; avoid retry loops
- [ ] `Run All` is sequential; `Run Parallel` only for eligible tasks
- [ ] group by `workspace` + `sessionId/sessionName`

Docs:
- Rules: `.nco-rules/KANBAN-BOARD-RULES.md`
- Guide: `docs/kanban-usage.md`

---

## ✅ Plan Usage (All AIs)

Plan usage rules apply to all AI providers.

Checklist:
- [ ] create a plan before execution
- [ ] record AI distribution and collaboration mode
- [ ] link tasks and keep status synced
- [ ] keep plan fields detailed

Docs:
- Rules: `.nco-rules/PLAN-BOARD-RULES.md`
- Model Selection: `.nco-rules/MODEL-SELECTION-GUIDELINES.md`
- Guide: `docs/plan-usage.md`

---

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────┐
│         NCO Real-time Discussion Platform               │
├─────────────────────────────────────────────────────────┤
│  Frontend (React + WebSocket)                           │
│  ├─ Discussion Lobby (Auto-redirect on load)            │
│  ├─ Live Chat Interface (Token streaming)               │
│  ├─ Real-time Sentiment Analysis                        │
│  ├─ Topic Tracking & Intervention                       │
│  └─ Multi-AI Turn Management                            │
└─────────────────┬───────────────────────────────────────┘
                  │ WebSocket (ws://localhost:6201)
                  │ HTTP API (http://localhost:6200)
┌─────────────────▼───────────────────────────────────────┐
│  NCO Engine (WSL/Linux)                                 │
│  ├─ WebSocket Server (6201) - Real-time streaming       │
│  ├─ API Gateway (6200) - HTTP endpoints                 │
│  ├─ BullMQ Workers (9 AI providers)                     │
│  ├─ Redis Queue System - Task distribution              │
│  ├─ SQLite Database - Chat history & analytics          │
│  └─ CLI Wrappers (claude-code, opencode, gemini, etc.)  │
└─────────────────────────────────────────────────────────┘
```

---

## 📦 What's Inside

### Core Components (Real-time Discussion First)

- **`src/components/chat/modes/DiscussionChat.tsx`** - Live multi-AI discussion mode (PRIMARY)
- **`src/components/chat/modes/ConsensusChat.tsx`** - AI consensus through real-time debate
- **`src/components/chat/modes/ParallelChat.tsx`** - Simultaneous AI execution with live streaming
- **`src/components/chat/UnifiedChatSidebar.tsx`** - Unified chat interface with all modes
- **`src/lib/unified-chat-engine.ts`** - Real-time chat orchestration engine
- **`src/lib/nco-websocket.ts`** - WebSocket client for token-by-token streaming
- **`src/hooks/useNCOTask.ts`** - React hook for task submission with WebSocket support

### Discussion Modes

🎭 **Discussion Mode** (Default) - Multiple AIs discuss in turns, real-time intervention
🤝 **Consensus Mode** - AIs reach agreement through structured debate
⚡ **Parallel Mode** - Execute multiple AIs simultaneously with live results
🎯 **Delegation Mode** - Smart router selects best AI for the task
🤖 **Agent Mode** - Autonomous agent with tool execution
👤 **Individual Mode** - Single AI conversation (fallback)

---

## 🚀 Quick Start

### Prerequisites

1. **NCO Engine Running on WSL:**
   ```bash
   cd /opt/neural-cli-orchestrator
   pm2 start ecosystem.config.js
   pm2 status  # Should show 11 workers online (9 AI + gateway + ws)
   ```

2. **Node.js 18+ installed**

### Start Real-time Discussion

```bash
# Option 1: Start full stack (recommended)
npm run nco:start

# Option 2: Start dashboard only (if NCO already running)
npm run dev

# Dashboard opens at http://localhost:6260
# Auto-redirects to Discussion Lobby (/chat/unified?mode=discussion)
```

### Your First Discussion

1. **Select AI Participants** - Choose 2-3 AIs (recommended: claude-code, gemini, opencode)
2. **Enter Discussion Topic** - "Analyze the pros and cons of microservices architecture"
3. **Watch Live Discussion** - AIs respond in real-time with token streaming
4. **Intervene Anytime** - Click "Intervene" to add your input mid-discussion
5. **View Analytics** - Real-time sentiment and topic tracking

The dashboard will be available at **http://localhost:6260**

---

## ⚙️ Configuration

### Environment Variables

Edit `.env.local`:

```env
# NCO API Gateway (HTTP)
VITE_NCO_API_URL=http://localhost:6200

# NCO WebSocket Server (Real-time streaming)
VITE_NCO_WS_URL=ws://localhost:6201

# Development mode
NODE_ENV=development
```

### Vite Proxy Configuration

The dashboard uses Vite's proxy feature to forward API requests:

```typescript
// vite.config.ts
server: {
  proxy: {
    '/api/tasks': { target: 'http://localhost:6200' },
    '/api/queues': { target: 'http://localhost:6200' },
    '/nco-ws': { target: 'ws://localhost:6201', ws: true },
  }
}
```

This allows the frontend to make requests to `/api/tasks` which are automatically forwarded to the NCO engine.

---

## 📚 Usage Examples

### Real-time Discussion (Primary Use Case)

```typescript
// Navigate to discussion mode (default behavior)
<UnifiedChatSidebar mode="discussion" />

// Discussion automatically:
// 1. Enables WebSocket streaming (no polling)
// 2. Shows live token-by-token responses
// 3. Tracks sentiment and topics in real-time
// 4. Allows mid-discussion intervention
// 5. Maintains turn-taking between AIs
```

### CLI Commands (Slash Commands)

```bash
# Primary command - Start real-time discussion
/nco-discussion
# Example: "/nco-discussion gemini claude-code opencode: Compare React vs Vue"

# Consensus mode - AIs reach agreement
/nco-consensus
# Example: "/nco-consensus: Best database for real-time chat?"

# Parallel execution - Run multiple AIs simultaneously
/nco-parallel
# Example: "/nco-parallel gemini codex aider: Review this PR"

# Broadcast to all AIs
/nco-broadcast
# Example: "/nco-broadcast: What are common security vulnerabilities?"

# Single AI task (fallback)
/nco-task <provider> <prompt>
# Example: "/nco-task claude-code: Explain this error"
```

### WebSocket Streaming (Enabled by Default)

```typescript
import { useNCOTask } from '@/hooks/useNCOTask';

const { submitTask, chunks, isStreaming } = useNCOTask('gemini', {
  enableWebSocket: true,   // Default: true (real-time first)
  onChunk: (chunk) => {
    // Receive token-by-token updates
    console.log('Live token:', chunk);
  },
  onComplete: (result) => {
    // Final result when streaming completes
    console.log('Discussion completed:', result);
  },
});
```

---

## 🛠️ Development

### Available Scripts

```bash
# Real-time Discussion Platform
npm run nco:start        # Start full NCO stack (Redis + n8n + Backend + Dashboard)
npm run nco:stop         # Stop all NCO services
npm run nco:status       # Check system health and AI provider status
npm run dev              # Start dashboard only (if NCO already running)

# Build & Quality
npm run build            # Build for production (TypeScript + Vite + service worker)
npm run preview          # Preview production build locally
npm run lint             # Run ESLint
tsc -b                   # TypeScript check only

# Testing (Playwright E2E - 427 test specs)
npm run test             # Run all tests
npm run test:ui          # Interactive UI mode
npm run test:headed      # Visible browser mode
npm run test:report      # View HTML test report

# Database
npm run db:migrate       # Initialize/migrate SQLite database
npm run db:schema        # Show database tables

# Analysis
npm run analyze:bundle   # Analyze production bundle sizes
```

### Project Structure

```
/mnt/d/NCO-Dashboard/
├── src/
│   ├── components/
│   │   ├── chat/
│   │   │   ├── modes/
│   │   │   │   ├── DiscussionChat.tsx    # Real-time discussion mode
│   │   │   │   ├── ConsensusChat.tsx     # Consensus mode
│   │   │   │   ├── ParallelChat.tsx      # Parallel execution
│   │   │   │   ├── AgentChat.tsx         # Agent mode
│   │   │   │   └── IndividualChat.tsx    # Single AI mode
│   │   │   ├── UnifiedChatSidebar.tsx    # Main chat interface
│   │   │   └── shared/
│   │   │       ├── UnifiedAISelector.tsx # AI provider selector
│   │   │       └── ...
│   │   ├── ai/
│   │   │   ├── AILiveStatus.tsx          # Real-time AI status
│   │   │   └── RateLimitAnalytics.tsx    # Rate limit tracking
│   │   └── ...
│   ├── lib/
│   │   ├── unified-chat-engine.ts        # Real-time chat orchestration
│   │   ├── nco-websocket.ts              # WebSocket streaming
│   │   ├── nco-client.ts                 # HTTP API client
│   │   ├── learning/                     # Learning system
│   │   │   ├── pattern-detector.ts       # Error pattern detection
│   │   │   ├── rule-engine.ts            # Prevention rules
│   │   │   └── ...
│   │   └── governance/
│   │       └── circuit-breaker.ts        # Resilience pattern
│   ├── hooks/
│   │   ├── useNCOTask.ts                 # Task submission with WebSocket
│   │   ├── useCentralRateLimits.ts       # Rate limit management
│   │   └── ...
│   ├── pages/
│   │   ├── LandingPage.tsx               # Landing with auto-redirect
│   │   ├── LearningDashboard.tsx         # Learning system UI
│   │   └── ...
│   └── stores/
│       └── chat-store.ts                 # Chat state management
├── plugins/                               # 60 Vite plugins
│   ├── vite-chat-plugin.ts               # Chat session management
│   ├── vite-learning-plugin.ts           # Learning system APIs
│   ├── vite-health-plugin.ts             # Health & circuit breaker
│   └── ...
├── .nco-workspace/                        # NCO workspace files
│   ├── skills/installed/                 # NCO skills
│   ├── plugins/                          # Custom plugins
│   └── *.json                            # Config files
├── .nco-rules/                           # AI collaboration rules
│   ├── MANDATORY-NCO-MASTER-RULES.md
│   ├── MANDATORY-AI-COLLABORATION-RULES.md
│   └── ...
├── .claude/                              # Claude Code configuration
│   ├── commands/                         # Slash commands
│   └── hooks/                            # Quality verification
├── vite.config.ts                        # Vite + 60 plugins
├── package.json                          # Dependencies
└── CLAUDE.md                             # Project documentation
```

---

## 🔌 API Integration

### Real-time Communication (WebSocket Primary)

The dashboard uses **WebSocket-first** architecture for real-time streaming:

| Protocol | Endpoint | Description | Use Case |
|----------|----------|-------------|----------|
| **WebSocket** | `ws://localhost:6201` | Token-by-token streaming | Discussion, Consensus, Parallel (Primary) |
| HTTP | `http://localhost:6200/api/tasks` | Task submission | All modes |
| HTTP | `http://localhost:6200/api/chat/*` | Chat session management | History, analytics |
| SSE | `http://localhost:6200/api/chat/stream` | Server-sent events | Fallback streaming |

### WebSocket Message Format

**Client → Server (Task submission):**
```json
{
  "type": "task",
  "provider": "gemini",
  "prompt": "Explain microservices",
  "taskId": "uuid-here"
}
```

**Server → Client (Token streaming):**
```json
{
  "type": "chunk",
  "taskId": "uuid-here",
  "content": "Microservices are...",
  "timestamp": 1704802800000
}
```

**Server → Client (Completion):**
```json
{
  "type": "complete",
  "taskId": "uuid-here",
  "status": "completed",
  "executionTime": 2500
}
```

### HTTP API Endpoints (Fallback)

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/tasks` | Submit a new task |
| `GET` | `/api/tasks/:id?ai=:ai` | Get task status/result |
| `GET` | `/api/queues/:ai/status` | Get queue status |
| `POST` | `/api/cache/clear` | Clear response cache |
| `GET` | `/api/chat/sessions` | List chat sessions |
| `POST` | `/api/chat/sessions` | Create chat session |
| `GET` | `/api/chat/sessions/:id/messages` | Get chat history |
| `GET` | `/api/learning/overview` | Learning system dashboard |

---

## 🧪 Testing

### Playwright E2E Tests (427 test specs)

```bash
# Run all tests (427 specs)
npm run test

# Run with UI (interactive)
npm run test:ui

# Run in headed mode (visible browser)
npm run test:headed

# Run specific test file
npx playwright test tests/e2e/chat/discussion.spec.ts

# Run tests matching pattern
npx playwright test -g "real-time streaming"

# View test report
npm run test:report
```

### Manual Testing Checklist (Real-time Discussion)

1. **NCO Engine Health:**
   ```bash
   curl http://localhost:6200/health
   # Should return: {"status":"healthy"}

   # Check WebSocket server
   pm2 status | grep nco-websocket
   # Should show: online

   # Check all workers
   pm2 status
   # Should show 11 workers: 9 AI providers + gateway + websocket
   ```

2. **Real-time Discussion Test:**
   - Open http://localhost:6260
   - Auto-redirects to `/chat/unified?mode=discussion`
   - Select 2-3 AI providers (e.g., claude-code, gemini, opencode)
   - Enter prompt: "Compare React vs Vue"
   - Verify:
     - [ ] Token-by-token streaming appears instantly
     - [ ] AIs respond in turns
     - [ ] Sentiment analysis updates in real-time
     - [ ] Topic tracking shows detected topics
     - [ ] "Intervene" button is clickable mid-discussion
     - [ ] No ANSI codes in responses

3. **WebSocket Streaming Test:**
   - Open browser DevTools → Network → WS tab
   - Start a discussion
   - Verify WebSocket connection to `ws://localhost:6201`
   - Check message flow: `task` → `chunk` (multiple) → `complete`

4. **AI Provider Status:**
   ```bash
   curl http://localhost:6200/api/ai-providers/enabled
   # Should return 9 providers: claude-code, opencode, gemini, etc.
   ```

---

## 🐛 Troubleshooting

### Real-time Streaming Not Working

**Symptom:** No token-by-token updates, or "WebSocket disconnected" error

**Solution:**
1. Verify WebSocket server is running:
   ```bash
   pm2 status | grep nco-websocket
   # Should show: online

   # If not running:
   cd /opt/neural-cli-orchestrator
   pm2 restart nco-websocket
   ```

2. Check WebSocket port:
   ```bash
   netstat -tuln | grep 6201
   # Should show: LISTEN on 0.0.0.0:6201
   ```

3. Test WebSocket connection:
   ```bash
   # Install wscat if needed: npm i -g wscat
   wscat -c ws://localhost:6201
   # Should connect successfully
   ```

### Discussion Mode Shows No AIs

**Symptom:** AI selector is empty or shows "No providers available"

**Solution:**
1. Check AI provider status:
   ```bash
   curl http://localhost:6200/api/ai-providers/enabled
   # Should return 9 providers
   ```

2. Verify all workers are online:
   ```bash
   pm2 status
   # Should show 11 workers: 9 AI + gateway + websocket

   # Restart failed workers:
   pm2 restart all
   ```

3. Check provider configuration:
   ```bash
   cat .nco-workspace/ai-providers.json
   # All providers should have "enabled": true
   ```

### Dashboard Can't Connect to NCO

**Symptom:** Network errors in browser console

**Solution:**
1. Verify NCO engine is running:
   ```bash
   pm2 status
   # All 11 workers should be "online"
   ```

2. Check API is accessible:
   ```bash
   curl http://localhost:6200/health
   # Should return: {"status":"healthy"}
   ```

3. Check firewall/WSL port forwarding (Windows):
   ```powershell
   # Windows PowerShell (Admin)
   netsh interface portproxy show all

   # If no proxies, add them:
   netsh interface portproxy add v4tov4 listenport=6200 connectaddress=127.0.0.1 connectport=6200
   netsh interface portproxy add v4tov4 listenport=6201 connectaddress=127.0.0.1 connectport=6201
   ```

### Responses Contain ANSI Codes

**Symptom:** Output shows `[?2004h`, `[>7u`, etc.

**Solution:** This is fixed in NCO engine. Update to latest version:
```bash
cd /opt/neural-cli-orchestrator
git pull
npm install
npm run build
pm2 restart all
```

### Rate Limit Errors

**Symptom:** "Rate limit exceeded" or "429" errors

**Solution:** The dashboard has automatic rate limit handling:
1. View rate limits: Dashboard → Analytics → Rate Limits
2. System automatically applies cooldowns (10 min for quota_exceeded, 1 min for 429)
3. Use OpenCode as fallback (75+ LLMs with antigravity rotation)
4. Check cooldown status:
   ```bash
   curl http://localhost:6200/api/rate-limits/status
   ```

---

## 🎯 Real-time Features

### Live Discussion Analytics

The dashboard provides real-time analytics during AI discussions:

| Feature | Description | Location |
|---------|-------------|----------|
| **Sentiment Analysis** | Real-time emotional tone tracking | Discussion sidebar → Sentiment graph |
| **Topic Detection** | Automatic topic extraction | Discussion sidebar → Topics list |
| **Turn Management** | AI turn-taking coordination | Discussion controls |
| **Intervention** | Mid-discussion user input | "Intervene" button |
| **Token Streaming** | Character-by-character display | Chat messages |
| **Provider Status** | Live AI availability | Status bar (top) |
| **Rate Limit Tracking** | Real-time cooldown display | Analytics → Rate Limits |
| **Performance Metrics** | Response time, token count | Chat message footer |

### Circuit Breaker System

Automatic failover and resilience:

- **States**: `CLOSED` (healthy) → `OPEN` (failing) → `HALF_OPEN` (testing)
- **Thresholds**: 5 failures to open, 3 successes to close
- **Timeout**: 30s before retry, 60s reset
- **Monitoring**: Real-time health dashboard at `/health`

### Learning System

Auto-learning from errors and patterns:

- **Pattern Detection**: Runs every 5 minutes
- **Rule Generation**: Automatic prevention rules
- **Metrics Aggregation**: Every 15 minutes
- **Dashboard**: `/learning` route

---

## 📖 Related Documentation

- **Project Instructions:** `CLAUDE.md` (main documentation)
- **AI Collaboration Rules:** `.nco-rules/MANDATORY-AI-COLLABORATION-RULES.md`
- **Kanban Usage:** `.nco-rules/KANBAN-BOARD-RULES.md`
- **Model Selection:** `.nco-rules/MODEL-SELECTION-GUIDELINES.md`
- **NCO Engine:** `/opt/neural-cli-orchestrator/README.md`
- **API Specification:** `/opt/neural-cli-orchestrator/docs/api-spec.md`

---

## 🎨 Tech Stack

- **Framework:** React 19 + Vite 7
- **Language:** TypeScript 5.9
- **Styling:** Tailwind CSS 3.4 + Framer Motion
- **Real-time:** WebSocket (native) + SSE
- **HTTP Client:** Axios 1.13
- **State Management:** TanStack Query + Zustand
- **Code Editor:** Monaco Editor (lazy loaded)
- **Terminal:** xterm.js (lazy loaded)
- **Charts:** Recharts (lazy loaded)
- **Testing:** Playwright (427 E2E specs)
- **Build Tool:** Vite + Rollup
- **Database:** SQLite (NCO engine)
- **Queue:** Redis + BullMQ (NCO engine)
- **Workflow:** n8n (optional)
- **Plugins:** 60 custom Vite plugins

---

## 📝 License

Private project. Not for public distribution.

---

## 🤝 Contributing

This is a real-time AI discussion platform built on the NCO (Neural CLI Orchestrator) engine.

**Key Principles:**
- ✅ **Real-time First** - WebSocket streaming by default
- ✅ **Discussion Priority** - Multi-AI collaboration is the primary feature
- ✅ **UI-only code** - No backend logic in dashboard
- ✅ **WebSocket + HTTP** - No direct Redis/database access
- ✅ **Clean separation** - Backend logic stays in NCO engine
- ✅ **Quality gates** - Auto-verification via `.claude/hooks/end-of-turn-check.sh`

**Before committing:**
```bash
tsc -b              # TypeScript check
npm run lint        # ESLint check
npm run test        # Run E2E tests (optional)
```

---

## 🔄 Project History

**Location:** `/mnt/d/NCO-Dashboard` (WSL2)
**Original Location:** `B:\2025-work\NCO-Dashboard` (Windows)
**Last Updated:** 2026-01-15
**Purpose:** Real-time AI discussion platform with WebSocket-first architecture

**Major Milestones:**
- **v2.0** (2025-11-26) - Pure frontend dashboard
- **v2.1** (2025-12-15) - WebSocket streaming added
- **v2.2** (2026-01-05) - Discussion mode priority
- **v2.3** (2026-01-09) - Real-time first architecture (current)

---

**Dashboard Version:** 2.3.0
**Last Updated:** 2026-01-15
**Status:** ✅ Production Ready - Real-time Discussion Platform
**AI Providers:** 9 active (claude-code, opencode, gemini, codex, aider, cursor-agent, copilot, ollama, gemini-api)
**Test Coverage:** 427 Playwright E2E specs
