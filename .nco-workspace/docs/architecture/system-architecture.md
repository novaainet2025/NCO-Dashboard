# System Architecture

**NCO Dashboard v2.0 - Technical Architecture Documentation**

---

## Table of Contents

1. [Executive Summary](#executive-summary)
2. [System Overview](#system-overview)
3. [Architecture Diagrams](#architecture-diagrams)
4. [Component Descriptions](#component-descriptions)
5. [Data Flow](#data-flow)
6. [Technology Stack](#technology-stack)
7. [Design Patterns](#design-patterns)
8. [Security Architecture](#security-architecture)
9. [Performance Considerations](#performance-considerations)
10. [Deployment Architecture](#deployment-architecture)

---

## Executive Summary

NCO Dashboard is a **pure frontend React application** that serves as a remote management interface for the Neural CLI Orchestrator (NCO) Engine. It follows a **headless-first architecture** where all business logic, AI orchestration, and state management happens on the backend (NCO Engine running on WSL/Linux).

### Key Architectural Principles

| Principle | Description |
|-----------|-------------|
| **Separation of Concerns** | UI logic separated from business logic |
| **Headless-First** | Zero backend code in the dashboard |
| **API-Driven** | All operations via REST/WebSocket APIs |
| **Real-time Ready** | WebSocket support for live updates |
| **Stateless Frontend** | No persistent state in the dashboard |
| **Progressive Enhancement** | Works with polling if WebSocket fails |

---

## System Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                    HIGH-LEVEL ARCHITECTURE                      │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  ┌────────────────────────────────────────────────────────┐    │
│  │         NCO DASHBOARD (Windows - Frontend)             │    │
│  │                                                        │    │
│  │  ┌──────────┐  ┌──────────┐  ┌──────────┐           │    │
│  │  │  React   │  │  Vite    │  │ Tailwind │           │    │
│  │  │   19     │  │   7      │  │   CSS    │           │    │
│  │  └──────────┘  └──────────┘  └──────────┘           │    │
│  │                                                        │    │
│  │  ┌──────────────────────────────────────────────┐    │    │
│  │  │         Component Layer                       │    │    │
│  │  │  - Dashboard, Tasks, Chat, Monitoring        │    │    │
│  │  └──────────────────────────────────────────────┘    │    │
│  │                                                        │    │
│  │  ┌──────────────────────────────────────────────┐    │    │
│  │  │         API Client Layer                      │    │    │
│  │  │  - NCO Client (HTTP)                          │    │    │
│  │  │  - WebSocket Client                           │    │    │
│  │  │  - State Management (Zustand)                 │    │    │
│  │  └──────────────────────────────────────────────┘    │    │
│  │                                                        │    │
│  └────────────────────┬───────────────────────────────────    │
│                       │ HTTP/WebSocket                         │
│                       │ localhost:6200/3001                    │
│                       v                                        │
│  ┌────────────────────────────────────────────────────────┐    │
│  │         NCO ENGINE (WSL/Linux - Backend)               │    │
│  │                                                        │    │
│  │  ┌──────────────────────────────────────────────┐    │    │
│  │  │         API Gateway (Express)                 │    │    │
│  │  │  - REST Endpoints                             │    │    │
│  │  │  - WebSocket Server (Socket.io)              │    │    │
│  │  │  - Authentication (future)                    │    │    │
│  │  └──────────────────────────────────────────────┘    │    │
│  │                       │                                │    │
│  │                       v                                │    │
│  │  ┌──────────────────────────────────────────────┐    │    │
│  │  │         Orchestration Layer                   │    │    │
│  │  │  - Task Router                                │    │    │
│  │  │  - Agent Dispatcher                           │    │    │
│  │  │  - BullMQ Queues                              │    │    │
│  │  └──────────────────────────────────────────────┘    │    │
│  │                       │                                │    │
│  │        ┌──────────────┼──────────────┐                │    │
│  │        │              │              │                │    │
│  │        v              v              v                │    │
│  │  ┌─────────┐    ┌─────────┐    ┌─────────┐          │    │
│  │  │ Gemini  │    │ Claude  │    │ Codex   │          │    │
│  │  │ Worker  │    │ Worker  │    │ Worker  │          │    │
│  │  └─────────┘    └─────────┘    └─────────┘          │    │
│  │                                                        │    │
│  │  ┌──────────────────────────────────────────────┐    │    │
│  │  │         Data Layer                            │    │    │
│  │  │  - Redis (Queue + Cache)                      │    │    │
│  │  │  - ChromaDB (Vector Store - future)           │    │    │
│  │  │  - File System                                │    │    │
│  │  └──────────────────────────────────────────────┘    │    │
│  │                                                        │    │
│  └────────────────────────────────────────────────────────    │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

---

## Architecture Diagrams

### Frontend Component Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                    FRONTEND ARCHITECTURE                        │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │                    Presentation Layer                    │   │
│  │                                                          │   │
│  │  ┌──────────┐  ┌──────────┐  ┌──────────┐             │   │
│  │  │Dashboard │  │  Tasks   │  │   Chat   │             │   │
│  │  │   Page   │  │   Page   │  │   Page   │             │   │
│  │  └──────────┘  └──────────┘  └──────────┘             │   │
│  │                                                          │   │
│  │  ┌──────────┐  ┌──────────┐  ┌──────────┐             │   │
│  │  │ Daemons  │  │  Collab  │  │  Health  │             │   │
│  │  │   Page   │  │   Page   │  │   Page   │             │   │
│  │  └──────────┘  └──────────┘  └──────────┘             │   │
│  │                                                          │   │
│  └──────────────────────┬───────────────────────────────────   │
│                         │                                       │
│                         v                                       │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │                    Component Layer                       │   │
│  │                                                          │   │
│  │  ┌───────────────────────────────────────────────┐     │   │
│  │  │  Common Components                             │     │   │
│  │  │  - LoadingSpinner, StatusBadge, Toast          │     │   │
│  │  │  - CommandPalette, Pagination                  │     │   │
│  │  └───────────────────────────────────────────────┘     │   │
│  │                                                          │   │
│  │  ┌───────────────────────────────────────────────┐     │   │
│  │  │  Task Components                               │     │   │
│  │  │  - TaskList, TaskDetailModal                   │     │   │
│  │  │  - SubtaskList, TaskMonitor                    │     │   │
│  │  └───────────────────────────────────────────────┘     │   │
│  │                                                          │   │
│  │  ┌───────────────────────────────────────────────┐     │   │
│  │  │  Chat Components                               │     │   │
│  │  │  - ChatInput, MessageList, ChatSidebar         │     │   │
│  │  │  - ContextIndicator, SymbolAutocomplete        │     │   │
│  │  └───────────────────────────────────────────────┘     │   │
│  │                                                          │   │
│  │  ┌───────────────────────────────────────────────┐     │   │
│  │  │  Monitoring Components                         │     │   │
│  │  │  - HealthDashboard, ResourceMonitor            │     │   │
│  │  │  - AuditLogViewer, PerformanceCharts           │     │   │
│  │  └───────────────────────────────────────────────┘     │   │
│  │                                                          │   │
│  └──────────────────────┬───────────────────────────────────   │
│                         │                                       │
│                         v                                       │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │                    Business Logic Layer                 │   │
│  │                                                          │   │
│  │  ┌───────────────────────────────────────────────┐     │   │
│  │  │  State Management (Zustand)                    │     │   │
│  │  │  - chatStore: Chat history & sessions          │     │   │
│  │  │  - layoutStore: UI layout state                │     │   │
│  │  │  - fixHistoryStore: Error fix history          │     │   │
│  │  └───────────────────────────────────────────────┘     │   │
│  │                                                          │   │
│  │  ┌───────────────────────────────────────────────┐     │   │
│  │  │  Custom Hooks                                  │     │   │
│  │  │  - useNCOTask: Task submission & polling       │     │   │
│  │  │  - useNCOAIStatus: AI/daemon status (central)   │     │   │
│  │  │  - useTaskMetadata: Subtasks + deps + tags     │     │   │
│  │  └───────────────────────────────────────────────┘     │   │
│  │                                                          │   │
│  └──────────────────────┬───────────────────────────────────   │
│                         │                                       │
│                         v                                       │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │                    API Client Layer                     │   │
│  │                                                          │   │
│  │  ┌───────────────────────────────────────────────┐     │   │
│  │  │  NCO Client (nco-client.ts)                    │     │   │
│  │  │  - submitTask()                                │     │   │
│  │  │  - getTaskResult()                             │     │   │
│  │  │  - waitForTask()                               │     │   │
│  │  │  - cancelTask()                                │     │   │
│  │  │  - healthCheck()                               │     │   │
│  │  └───────────────────────────────────────────────┘     │   │
│  │                                                          │   │
│  │  ┌───────────────────────────────────────────────┐     │   │
│  │  │  WebSocket Client (nco-websocket.ts)           │     │   │
│  │  │  - connect()                                   │     │   │
│  │  │  - on('task:update')                           │     │   │
│  │  │  - on('task:chunk')                            │     │   │
│  │  │  - disconnect()                                │     │   │
│  │  └───────────────────────────────────────────────┘     │   │
│  │                                                          │   │
│  │  ┌───────────────────────────────────────────────┐     │   │
│  │  │  API Module (api.ts)                           │     │   │
│  │  │  - getTasks(), getDaemons()                    │     │   │
│  │  │  - getSubtasks(), createSubtask()              │     │   │
│  │  │  - delegateTask(), getAIMessages()             │     │   │
│  │  └───────────────────────────────────────────────┘     │   │
│  │                                                          │   │
│  └──────────────────────────────────────────────────────────   │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

### Backend Architecture (NCO Engine)

```
┌─────────────────────────────────────────────────────────────────┐
│                    BACKEND ARCHITECTURE                         │
│                    (NCO Engine on WSL)                          │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │                    API Gateway Layer                     │   │
│  │                                                          │   │
│  │  ┌───────────────────────────────────────────────┐     │   │
│  │  │  Express Server (Port 3000)                    │     │   │
│  │  │  - REST API endpoints                          │     │   │
│  │  │  - Request validation                          │     │   │
│  │  │  - CORS middleware                             │     │   │
│  │  │  - Rate limiting                               │     │   │
│  │  └───────────────────────────────────────────────┘     │   │
│  │                                                          │   │
│  │  ┌───────────────────────────────────────────────┐     │   │
│  │  │  WebSocket Server (Port 3001)                  │     │   │
│  │  │  - Socket.io server                            │     │   │
│  │  │  - Real-time event broadcasting                │     │   │
│  │  │  - Connection management                       │     │   │
│  │  └───────────────────────────────────────────────┘     │   │
│  │                                                          │   │
│  └──────────────────────┬───────────────────────────────────   │
│                         │                                       │
│                         v                                       │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │                    Orchestration Layer                  │   │
│  │                                                          │   │
│  │  ┌───────────────────────────────────────────────┐     │   │
│  │  │  Task Router                                   │     │   │
│  │  │  - Routes tasks to appropriate AI queue        │     │   │
│  │  │  - Load balancing                              │     │   │
│  │  │  - Priority management                         │     │   │
│  │  └───────────────────────────────────────────────┘     │   │
│  │                                                          │   │
│  │  ┌───────────────────────────────────────────────┐     │   │
│  │  │  BullMQ Manager                                │     │   │
│  │  │  - Queue creation & management                 │     │   │
│  │  │  - Job scheduling                              │     │   │
│  │  │  - Retry logic                                 │     │   │
│  │  │  - Dead letter queue                           │     │   │
│  │  └───────────────────────────────────────────────┘     │   │
│  │                                                          │   │
│  │  ┌───────────────────────────────────────────────┐     │   │
│  │  │  Agent Dispatcher                              │     │   │
│  │  │  - Inter-agent communication                   │     │   │
│  │  │  - Task delegation                             │     │   │
│  │  │  - Result aggregation                          │     │   │
│  │  └───────────────────────────────────────────────┘     │   │
│  │                                                          │   │
│  └──────────────────────┬───────────────────────────────────   │
│                         │                                       │
│        ┌────────────────┼────────────────┐                     │
│        │                │                │                     │
│        v                v                v                     │
│  ┌──────────┐     ┌──────────┐     ┌──────────┐              │
│  │ Gemini   │     │ Claude   │     │ Codex    │              │
│  │ Worker   │     │ Worker   │     │ Worker   │              │
│  │          │     │          │     │          │              │
│  │ - CLI    │     │ - CLI    │     │ - CLI    │              │
│  │ - Exec   │     │ - Exec   │     │ - Exec   │              │
│  │ - Parse  │     │ - Parse  │     │ - Parse  │              │
│  └──────────┘     └──────────┘     └──────────┘              │
│                                                                 │
│  ┌──────────┐     ┌──────────┐     ┌──────────┐              │
│  │ Ollama   │     │ Copilot  │     │ Cursor   │              │
│  │ Worker   │     │ Worker   │     │ Worker   │              │
│  └──────────┘     └──────────┘     └──────────┘              │
│                                                                 │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │                    Data Layer                           │   │
│  │                                                          │   │
│  │  ┌───────────────────────────────────────────────┐     │   │
│  │  │  Redis (Port 6379)                             │     │   │
│  │  │  - Task queues                                 │     │   │
│  │  │  - Response cache                              │     │   │
│  │  │  - Session storage                             │     │   │
│  │  │  - Rate limit tracking                         │     │   │
│  │  └───────────────────────────────────────────────┘     │   │
│  │                                                          │   │
│  │  ┌───────────────────────────────────────────────┐     │   │
│  │  │  File System                                   │     │   │
│  │  │  - Task logs                                   │     │   │
│  │  │  - Configuration files                         │     │   │
│  │  │  - Workspace data                              │     │   │
│  │  └───────────────────────────────────────────────┘     │   │
│  │                                                          │   │
│  └──────────────────────────────────────────────────────────   │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

---

## Component Descriptions

### Frontend Components

#### Core Libraries

| Component | Technology | Purpose |
|-----------|------------|---------|
| **React 19** | UI Framework | Component-based UI |
| **Vite 7** | Build Tool | Fast development & bundling |
| **TypeScript 5.9** | Language | Type safety |
| **Tailwind CSS 3.4** | Styling | Utility-first CSS |
| **Framer Motion** | Animation | Smooth UI animations |
| **Zustand** | State Management | Lightweight state management |

#### API Clients

**NCO Client (`nco-client.ts`)**
- HTTP client for NCO REST API
- Request/response handling
- Retry logic with exponential backoff
- Task polling mechanism
- Type-safe API interface

**WebSocket Client (`nco-websocket.ts`)**
- Real-time event streaming
- Connection lifecycle management
- Automatic reconnection
- Event subscription system

#### UI Components

**Layout Components**
- `MainLayout`: Main app structure
- `Sidebar`: Navigation menu
- `Header`: Top bar with status indicators
- `ResizablePanel`: Draggable panel dividers

**Task Components**
- `TaskList`: Filterable task list
- `TaskDetailModal`: Full task information
- `TaskMonitor`: Real-time task monitoring
- `SubtaskList`: Hierarchical task view

**Chat Components**
- `ChatSidebar`: AI conversation interface
- `ChatInput`: Message input with autocomplete
- `MessageList`: Chat history display
- `ContextIndicator`: Shows active context

**Monitoring Components**
- `HealthDashboard`: System health overview
- `ResourceMonitor`: Resource usage metrics
- `AuditLogViewer`: Security audit logs
- `PerformanceCharts`: Visual analytics

---

### Backend Components

#### API Gateway

**Express Server**
- REST API endpoints
- WebSocket server integration
- CORS configuration
- Rate limiting middleware
- Error handling

**Routes:**
```javascript
/api/tasks          - Task management
/api/daemons        - Daemon control
/api/workspaces     - Workspace management
/api/task-master    - Advanced task features
/api/ai             - AI collaboration
/api/stats          - Statistics & metrics
/health             - Health check
```

#### Worker Architecture

Each AI has a dedicated worker process:

```javascript
// Worker structure
class AIWorker {
  constructor(aiName) {
    this.queue = new Queue(aiName, { connection: redis });
    this.processor = this.processTask.bind(this);
  }

  async processTask(job) {
    const { prompt, timeout } = job.data;

    // Execute AI CLI command
    const result = await this.executeCommand(prompt);

    // Clean ANSI codes
    const cleanResponse = this.cleanOutput(result.stdout);

    // Return result
    return {
      response: cleanResponse,
      exitCode: result.exitCode,
      executionTime: result.duration,
    };
  }
}
```

#### BullMQ Queue System

```javascript
// Queue configuration
const queueConfig = {
  defaultJobOptions: {
    attempts: 3,
    backoff: {
      type: 'exponential',
      delay: 2000,
    },
    removeOnComplete: {
      age: 3600, // 1 hour
      count: 1000,
    },
    removeOnFail: {
      age: 86400, // 24 hours
    },
  },
};

// Per-AI queues
const queues = {
  gemini: new Queue('gemini', queueConfig),
  claude: new Queue('claude-code', queueConfig),
  codex: new Queue('codex', queueConfig),
  // ...
};
```

---

## Data Flow

### Task Submission Flow

```
┌─────────────────────────────────────────────────────────────────┐
│                    TASK SUBMISSION FLOW                         │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  [User Input]                                                   │
│       │                                                         │
│       v                                                         │
│  ┌─────────────────────────────────────────────┐               │
│  │ 1. Frontend: ChatInput Component            │               │
│  │    - Validate input                          │               │
│  │    - Build TaskInput object                  │               │
│  └──────────────┬──────────────────────────────┘               │
│                 │                                               │
│                 v                                               │
│  ┌─────────────────────────────────────────────┐               │
│  │ 2. API Client: ncoClient.submitTask()       │               │
│  │    - HTTP POST /api/tasks                    │               │
│  │    - Add timeout & retry logic               │               │
│  └──────────────┬──────────────────────────────┘               │
│                 │                                               │
│                 v                                               │
│  ┌─────────────────────────────────────────────┐               │
│  │ 3. Backend: API Gateway                     │               │
│  │    - Validate request                        │               │
│  │    - Check rate limits                       │               │
│  │    - Generate taskId                         │               │
│  └──────────────┬──────────────────────────────┘               │
│                 │                                               │
│                 v                                               │
│  ┌─────────────────────────────────────────────┐               │
│  │ 4. Orchestrator: Task Router                │               │
│  │    - Select queue based on AI                │               │
│  │    - Add to BullMQ queue                     │               │
│  │    - Set priority                            │               │
│  └──────────────┬──────────────────────────────┘               │
│                 │                                               │
│                 v                                               │
│  ┌─────────────────────────────────────────────┐               │
│  │ 5. Return to Frontend                        │               │
│  │    { taskId, status: 'queued' }              │               │
│  └──────────────┬──────────────────────────────┘               │
│                 │                                               │
│                 v                                               │
│  ┌─────────────────────────────────────────────┐               │
│  │ 6. Frontend: Start Polling or WebSocket     │               │
│  │    - Poll /api/tasks/:id every 500ms         │               │
│  │    - OR listen to WebSocket events           │               │
│  └──────────────┬──────────────────────────────┘               │
│                 │                                               │
│                 v                                               │
│  ┌─────────────────────────────────────────────┐               │
│  │ 7. Backend: Worker Processes Task            │               │
│  │    - Execute AI CLI command                  │               │
│  │    - Clean ANSI codes                        │               │
│  │    - Store result in Redis                   │               │
│  └──────────────┬──────────────────────────────┘               │
│                 │                                               │
│                 v                                               │
│  ┌─────────────────────────────────────────────┐               │
│  │ 8. Notify Frontend                           │               │
│  │    - WebSocket: emit('task:complete')        │               │
│  │    - OR: Polling detects status change       │               │
│  └──────────────┬──────────────────────────────┘               │
│                 │                                               │
│                 v                                               │
│  ┌─────────────────────────────────────────────┐               │
│  │ 9. Frontend: Display Result                  │               │
│  │    - Update UI with response                 │               │
│  │    - Update task list                        │               │
│  │    - Show notification                       │               │
│  └─────────────────────────────────────────────┘               │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

### Real-Time Update Flow (WebSocket)

```
Frontend                  Backend                   Worker
   │                         │                         │
   │  ws.connect()           │                         │
   ├────────────────────────>│                         │
   │                         │                         │
   │  ws.on('task:update')   │                         │
   │<────────────────────────┤                         │
   │                         │                         │
   │                         │  Task processing        │
   │                         │<────────────────────────┤
   │                         │                         │
   │  emit('task:chunk')     │                         │
   │<────────────────────────┤                         │
   │                         │                         │
   │  emit('task:chunk')     │                         │
   │<────────────────────────┤                         │
   │                         │                         │
   │                         │  Task complete          │
   │                         │<────────────────────────┤
   │                         │                         │
   │  emit('task:complete')  │                         │
   │<────────────────────────┤                         │
   │                         │                         │
```

---

## Technology Stack

### Frontend Stack

| Category | Technology | Version | Purpose |
|----------|------------|---------|---------|
| **Framework** | React | 19.1.1 | UI components |
| **Build Tool** | Vite | 7.1.7 | Fast development & bundling |
| **Language** | TypeScript | 5.9.3 | Type safety |
| **Styling** | Tailwind CSS | 3.4.18 | Utility-first CSS |
| **Animation** | Framer Motion | 12.23.24 | UI animations |
| **State** | Zustand | (via custom stores) | Global state |
| **HTTP** | Axios | 1.13.2 | API requests |
| **WebSocket** | Native WebSocket | - | Real-time events |
| **Charts** | Recharts | 3.3.0 | Data visualization |
| **Icons** | Lucide React | 0.546.0 | Icon library |
| **Terminal** | xterm.js | 5.5.0 | Terminal emulator |
| **Editor** | Monaco Editor | 4.7.0 | Code editor |
| **Testing** | Playwright | 1.56.1 | E2E testing |

### Backend Stack (NCO Engine)

| Category | Technology | Purpose |
|----------|------------|---------|
| **Runtime** | Node.js 20 | Server runtime |
| **Framework** | Express | REST API |
| **Queue** | BullMQ + Redis | Task queue management |
| **WebSocket** | Socket.io | Real-time communication |
| **Process Manager** | PM2 | Worker orchestration |
| **Cache** | Redis | Response caching |
| **CLI Execution** | child_process | AI CLI wrappers |
| **ANSI Cleaning** | strip-ansi | Output sanitization |

---

## Design Patterns

### Frontend Patterns

#### 1. Container/Presenter Pattern

```typescript
// Container (handles logic)
export function TaskListContainer() {
  const { data, isLoading } = useQuery('tasks', api.getTasks);

  return <TaskListPresenter tasks={data?.tasks} loading={isLoading} />;
}

// Presenter (pure UI)
interface TaskListPresenterProps {
  tasks: Task[];
  loading: boolean;
}

export function TaskListPresenter({ tasks, loading }: TaskListPresenterProps) {
  if (loading) return <LoadingSpinner />;
  return <div>{tasks.map(renderTask)}</div>;
}
```

#### 2. Custom Hooks Pattern

```typescript
export function useNCOTask(ai: AIProvider, options?: UseNCOTaskOptions) {
  const [state, setState] = useState<TaskState>({
    isLoading: false,
    response: null,
    error: null,
  });

  const submitTask = useCallback(async (input: TaskInput) => {
    setState({ isLoading: true, response: null, error: null });

    try {
      const result = await ncoClient.submitTask({ ...input, ai });
      setState({ isLoading: false, response: result, error: null });
    } catch (error) {
      setState({ isLoading: false, response: null, error });
    }
  }, [ai]);

  return { ...state, submitTask };
}
```

#### 3. Result Pattern

```typescript
type Result<T, E> =
  | { success: true; data: T }
  | { success: false; error: E };

// Usage
const result = await api.getTasks();

if (result.success) {
  console.log(result.data.tasks);
} else {
  console.error(result.error.message);
}
```

### Backend Patterns

#### 1. Worker Pattern

Each AI has a dedicated worker process that:
- Listens to its queue
- Processes tasks sequentially
- Handles retries automatically
- Reports results back

#### 2. Queue Pattern

BullMQ provides:
- Priority queues
- Job scheduling
- Retry logic
- Dead letter queue

#### 3. Event-Driven Pattern

WebSocket server broadcasts events:
- `task:update` - Status changes
- `task:complete` - Completion
- `task:error` - Failures
- `daemon:status` - Daemon changes

---

## Security Architecture

### Current Security Measures

| Layer | Measure | Status |
|-------|---------|--------|
| **Network** | Localhost-only access | ✓ Implemented |
| **CORS** | Restricted origins | ✓ Implemented |
| **Input Validation** | Request schema validation | ✓ Implemented |
| **Rate Limiting** | 100 req/min per IP | ✓ Implemented |
| **Error Handling** | No stack traces in production | ✓ Implemented |

### Future Security Enhancements

- **Authentication:** JWT-based auth for remote access
- **File System Sandbox:** Restrict AI file access
- **Secret Redaction:** Auto-mask API keys in logs
- **Audit Logging:** Track all administrative actions
- **Content Security Policy:** XSS protection

---

## Performance Considerations

### Frontend Optimizations

1. **Code Splitting:** Lazy load pages
2. **Memoization:** React.memo for expensive components
3. **Virtual Scrolling:** react-window for large lists
4. **Debouncing:** Search inputs debounced
5. **Caching:** Response caching in Zustand stores

### Backend Optimizations

1. **Redis Caching:** Frequently accessed data cached
2. **Queue Concurrency:** Limit per-worker concurrency
3. **Connection Pooling:** Redis connection pool
4. **Compression:** Gzip responses
5. **PM2 Clustering:** Multiple process instances (future)

### Metrics

| Metric | Target | Current |
|--------|--------|---------|
| **Page Load Time** | < 2s | ~1.2s |
| **API Response Time** | < 100ms | ~50ms |
| **Task Processing Time** | < 5s | ~2.5s (avg) |
| **WebSocket Latency** | < 50ms | ~20ms |
| **Memory Usage** | < 500MB | ~200MB |

---

## Deployment Architecture

### Development Environment

```
Windows Machine
├── Dashboard (Vite dev server)
│   └── http://localhost:6260
│
└── WSL2 Ubuntu
    └── NCO Engine
        ├── API Gateway (:6200)
        ├── WebSocket Server (:6201)
        ├── Redis (:6379)
        └── 6 Worker Processes
```

### Production Deployment (Future)

```
┌─────────────────────────────────────────┐
│  CDN (Static Assets)                    │
│  - Dashboard HTML/CSS/JS                │
└────────────┬────────────────────────────┘
             │
             v
┌─────────────────────────────────────────┐
│  Load Balancer                          │
└────────┬────────────────────────────────┘
         │
         ├──> NCO Engine Instance 1
         ├──> NCO Engine Instance 2
         └──> NCO Engine Instance 3
              │
              └──> Redis Cluster
```

---

## Conclusion

NCO Dashboard follows a clean, maintainable architecture that separates concerns, ensures type safety, and provides real-time capabilities. The headless-first design allows for easy scaling and future enhancements while maintaining simplicity.

**Key Takeaways:**

1. **Pure Frontend** - No backend logic in dashboard
2. **API-Driven** - All operations via REST/WebSocket
3. **Real-Time Ready** - WebSocket for live updates
4. **Type-Safe** - TypeScript throughout
5. **Scalable** - Queue-based architecture
6. **Maintainable** - Clear separation of concerns

---

**Last Updated:** 2025-11-26
**Version:** 2.0.0
**Author:** AG-10 (DevOps Engineer)
