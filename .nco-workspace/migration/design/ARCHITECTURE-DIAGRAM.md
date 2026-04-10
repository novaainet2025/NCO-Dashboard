# Architecture Diagrams
**Phase 2.1: Bash Daemon → TypeScript Worker Migration**

---

## 1. Current Bash Daemon Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                    AI Daemon (Bash Process)                     │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  ┌───────────────────────────────────────────────────────────┐ │
│  │ Initialization (250 lines)                                │ │
│  ├───────────────────────────────────────────────────────────┤ │
│  │ • Load 30+ bash libraries                                 │ │
│  │ • Acquire daemon lock (prevent duplicates)                │ │
│  │ • Validate WORKSPACE_ID                                   │ │
│  │ • Setup PID file, logging                                 │ │
│  │ • Start heartbeat loop (background)                       │ │
│  └───────────────────────────────────────────────────────────┘ │
│                                                                 │
│  ┌───────────────────────────────────────────────────────────┐ │
│  │ Worker Pool Management (150 lines)                        │ │
│  ├───────────────────────────────────────────────────────────┤ │
│  │ declare -a WORKER_PIDS=()                                 │ │
│  │                                                            │ │
│  │ clean_dead_workers() {                                    │ │
│  │   # Remove completed workers from array                   │ │
│  │ }                                                          │ │
│  │                                                            │ │
│  │ wait_for_worker_slot() {                                  │ │
│  │   # Block until MAX_WORKERS not exceeded                  │ │
│  │ }                                                          │ │
│  │                                                            │ │
│  │ process_message_worker() {                                │ │
│  │   # Background worker function                            │ │
│  │ }                                                          │ │
│  └───────────────────────────────────────────────────────────┘ │
│                                                                 │
│  ┌───────────────────────────────────────────────────────────┐ │
│  │ Main Loop (100 lines)                                     │ │
│  ├───────────────────────────────────────────────────────────┤ │
│  │ while true; do                                            │ │
│  │   clean_dead_workers()                                    │ │
│  │                                                            │ │
│  │   # Multi-workspace queue discovery                       │ │
│  │   ALL_QUEUES=$(get_all_workspace_queues "$AI_NAME")      │ │
│  │                                                            │ │
│  │   # Blocking Redis pop (1s timeout)                       │ │
│  │   BRPOP_RESULT=$(redis_cli BRPOP $ALL_QUEUES 1)          │ │
│  │                                                            │ │
│  │   if [ -n "$BRPOP_RESULT" ]; then                         │ │
│  │     wait_for_worker_slot()                                │ │
│  │                                                            │ │
│  │     # Spawn background worker (fork)                      │ │
│  │     process_message_worker "$MSG" &                       │ │
│  │     WORKER_PIDS+=("$!")                                   │ │
│  │   fi                                                       │ │
│  │                                                            │ │
│  │   sleep 0.1-0.5                                           │ │
│  │ done                                                       │ │
│  └───────────────────────────────────────────────────────────┘ │
│                                                                 │
│  ┌───────────────────────────────────────────────────────────┐ │
│  │ Background Worker (Forked Process)                        │ │
│  ├───────────────────────────────────────────────────────────┤ │
│  │ 1. Parse task JSON from Redis                            │ │
│  │ 2. Decode base64 content                                  │ │
│  │ 3. Call ai-driver-core.sh:process_task_async()          │ │
│  │    ├─ Update status to "running"                          │ │
│  │    ├─ Execute AI command (execute_*_command)              │ │
│  │    │  └─ CLI or API call with timeout                     │ │
│  │    ├─ Parse MCP commands (command-parser.sh)             │ │
│  │    ├─ Execute MCP proxies (file, git, exec, etc.)        │ │
│  │    ├─ Inject results into response                        │ │
│  │    └─ Atomic update: result + status = "completed"        │ │
│  │ 4. Publish lifecycle events                               │ │
│  │ 5. Exit (worker terminates)                               │ │
│  └───────────────────────────────────────────────────────────┘ │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

**Characteristics**:
- **Process Model**: Single daemon process + forked workers
- **Concurrency**: Fork-based (MAX_WORKERS limit)
- **Queue Polling**: Blocking BRPOP with sleep loop
- **Worker Lifetime**: Short-lived (one task then exit)
- **Code Size**: ~1600 lines per daemon

---

## 2. New TypeScript Worker Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                         BullMQ System                           │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  ┌───────────────────────────────────────────────────────────┐ │
│  │ Queue Manager (BullMQ)                                    │ │
│  ├───────────────────────────────────────────────────────────┤ │
│  │ ai:gemini        [Job1] [Job2] [Job3] ...                │ │
│  │ ai:codex         [Job1] [Job2] ...                        │ │
│  │ ai:ollama        [Job1] [Job2] [Job3] [Job4] [Job5] ...  │ │
│  │ ai:claude-code   [Job1] ...                               │ │
│  │ ai:copilot       [Job1] [Job2] ...                        │ │
│  │ ai:cursor-agent  [Job1] ...                               │ │
│  └───────────────────────────────────────────────────────────┘ │
│                           ↓                                     │
│  ┌───────────────────────────────────────────────────────────┐ │
│  │ Worker Pool (BullMQ)                                      │ │
│  ├───────────────────────────────────────────────────────────┤ │
│  │ Concurrency: configurable per worker                      │ │
│  │ Auto-scaling: based on queue depth                        │ │
│  │ Retry: exponential backoff                                │ │
│  │ Rate limiting: built-in                                   │ │
│  └───────────────────────────────────────────────────────────┘ │
│                           ↓                                     │
│  ┌───────────────────────────────────────────────────────────┐ │
│  │ TypeScript Worker Process                                 │ │
│  ├───────────────────────────────────────────────────────────┤ │
│  │                                                            │ │
│  │  ┌──────────────────────────────────────────────────────┐ │ │
│  │  │ BaseAIWorker (Abstract Class)                        │ │ │
│  │  ├──────────────────────────────────────────────────────┤ │ │
│  │  │ async processTask(job: Job) {                        │ │ │
│  │  │   // 1. Update status                                │ │ │
│  │  │   await this.updateStatus(job.data.taskId, 'running')│ │ │
│  │  │                                                       │ │ │
│  │  │   // 2. Execute AI (provider-specific)               │ │ │
│  │  │   const response = await this.execute(job.data.prompt)│ │ │
│  │  │                                                       │ │ │
│  │  │   // 3. Parse & execute MCP commands                 │ │ │
│  │  │   const augmented = await this.executeMCPCommands(   │ │ │
│  │  │     response                                          │ │ │
│  │  │   )                                                   │ │ │
│  │  │                                                       │ │ │
│  │  │   // 4. Atomic update (prevent stuck tasks)          │ │ │
│  │  │   await this.redis.hset(job.data.taskId, {           │ │ │
│  │  │     result: augmented,                                │ │ │
│  │  │     status: 'completed',                              │ │ │
│  │  │     progress: '100',                                  │ │ │
│  │  │     completed_at: new Date().toISOString()           │ │ │
│  │  │   })                                                  │ │ │
│  │  │                                                       │ │ │
│  │  │   // 5. Publish events                               │ │ │
│  │  │   await this.publishTaskCompleted(job.data.taskId)   │ │ │
│  │  │ }                                                     │ │ │
│  │  │                                                       │ │ │
│  │  │ abstract execute(prompt: string): Promise<string>    │ │ │
│  │  └──────────────────────────────────────────────────────┘ │ │
│  │                           ↓                               │ │
│  │  ┌──────────────────────────────────────────────────────┐ │ │
│  │  │ Provider Implementations                             │ │ │
│  │  ├──────────────────────────────────────────────────────┤ │ │
│  │  │ GeminiWorker extends BaseAIWorker {                 │ │ │
│  │  │   async execute(prompt) {                            │ │ │
│  │  │     if (this.apiKey) {                               │ │ │
│  │  │       // 1. Call Gemini API with tools               │ │ │
│  │  │       // 2. If functionCall detected:                │ │ │
│  │  │       //    - Execute MCP tool                       │ │ │
│  │  │       //    - Call API again with result             │ │ │
│  │  │       // 3. Return final text                        │ │ │
│  │  │     } else {                                          │ │ │
│  │  │       return exec('gemini -p ...', prompt)           │ │ │
│  │  │     }                                                 │ │ │
│  │  │   }                                                   │ │ │
│  │  │ }                                                     │ │ │
│  │  │                                                       │ │ │
│  │  │ CodexWorker extends BaseAIWorker { ... }            │ │ │
│  │  │ OllamaWorker extends BaseAIWorker { ... }           │ │ │
│  │  │ ClaudeCodeWorker extends BaseAIWorker { ... }       │ │ │
│  │  │ CopilotWorker extends BaseAIWorker { ... }          │ │ │
│  │  │ CursorAgentWorker extends BaseAIWorker { ... }      │ │ │
│  │  └──────────────────────────────────────────────────────┘ │ │
│  │                                                            │ │
│  └────────────────────────────────────────────────────────────┘ │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

**Characteristics**:
- **Process Model**: Long-running worker processes
- **Concurrency**: BullMQ-managed (configurable)
- **Queue Polling**: Event-driven (no polling)
- **Worker Lifetime**: Long-lived (handles many tasks)
- **Code Size**: ~700 lines total (shared base class)

---

## 3. Class Hierarchy Diagram

```
                    BaseAIWorker (Abstract)
                           │
                           │ Properties:
                           │ - aiName: string
                           │ - model: string
                           │ - timeout: number
                           │ - redis: RedisClient
                           │ - logger: Logger
                           │
                           │ Methods (Implemented):
                           │ + processTask(job): Promise<void>
                           │ + updateTaskStatus(...)
                           │ + executeMCPCommands(...)
                           │ + detectRateLimit(...)
                           │ + publishEvents(...)
                           │
                           │ Methods (Abstract):
                           │ + execute(prompt): Promise<string>
                           │ + initialize(): Promise<void>
                           │ + cleanup(): Promise<void>
                           │
         ┌─────────────────┼─────────────────┬──────────────────┐
         │                 │                 │                  │
         ▼                 ▼                 ▼                  ▼
  ┌─────────────┐   ┌─────────────┐   ┌─────────────┐   ┌─────────────┐
  │GeminiWorker │   │CodexWorker  │   │OllamaWorker │   │Claude/      │
  │             │   │             │   │             │   │Copilot/     │
  │+ executeAPI │   │+ executeAPI │   │+ executeHTTP│   │Cursor       │
  │+ executeCLI │   │+ executeCLI │   │             │   │Workers      │
  │+ handleFunc │   │+ handleTools│   │             │   │             │
  │  Calling    │   │             │   │             │   │+ executeCLI │
  └─────────────┘   └─────────────┘   └─────────────┘   └─────────────┘
```

---

## 4. MCP Integration Flow

```
┌────────────────────────────────────────────────────────────────┐
│ AI Response with MCP Commands                                  │
├────────────────────────────────────────────────────────────────┤
│                                                                │
│ "Sure! Let me read the file for you.                          │
│                                                                │
│ ```command:file_read                                          │
│ {"path": "/etc/hosts"}                                        │
│ ```                                                            │
│                                                                │
│ The file contents are above."                                 │
└────────────────────────────────────────────────────────────────┘
                           ↓
┌────────────────────────────────────────────────────────────────┐
│ CommandParser.parseCommands(response)                          │
├────────────────────────────────────────────────────────────────┤
│ • Regex match: /```command:(\w+)\n({.*?})\n```/g             │
│ • Extract: action = "file_read", params = {"path": "..."}    │
│ • Validate JSON                                                │
└────────────────────────────────────────────────────────────────┘
                           ↓
┌────────────────────────────────────────────────────────────────┐
│ ProxyRouter.dispatch(action, params)                           │
├────────────────────────────────────────────────────────────────┤
│ switch (action) {                                              │
│   case 'file_read':                                            │
│     return FileProxy.read(params.path)                         │
│   case 'file_write':                                           │
│     return FileProxy.write(params.path, params.content)        │
│   case 'exec_command':                                         │
│     return ExecProxy.execute(params.command)                   │
│   ...                                                           │
│ }                                                              │
└────────────────────────────────────────────────────────────────┘
                           ↓
┌────────────────────────────────────────────────────────────────┐
│ FileProxy.read('/etc/hosts')                                   │
├────────────────────────────────────────────────────────────────┤
│ • Security check: path allowed?                                │
│ • Read file contents                                           │
│ • Return result                                                │
└────────────────────────────────────────────────────────────────┘
                           ↓
┌────────────────────────────────────────────────────────────────┐
│ Result Injection                                               │
├────────────────────────────────────────────────────────────────┤
│ "Sure! Let me read the file for you.                          │
│                                                                │
│ ```command:file_read                                          │
│ {"path": "/etc/hosts"}                                        │
│ ```                                                            │
│                                                                │
│ ---                                                            │
│ command: file_read                                             │
│ status: 0                                                      │
│ 127.0.0.1   localhost                                          │
│ ::1         localhost                                          │
│ ---                                                            │
│                                                                │
│ The file contents are above."                                 │
└────────────────────────────────────────────────────────────────┘
```

---

## 5. Migration Phases Diagram

```
Phase 2.1.1: Foundation (2 days)
┌──────────────────────────────────┐
│ • BaseAIWorker class             │
│ • WorkspaceManager               │
│ • RateLimitDetector              │
│ • BullMQ infrastructure          │
└──────────────────────────────────┘
              ↓
Phase 2.1.2: MCP Integration (2 days)
┌──────────────────────────────────┐
│ • CommandParser                  │
│ • FileProxy                      │
│ • ExecProxy                      │
│ • GitProxy                       │
│ • TaskProxy                      │
│ • DirectoryProxy                 │
└──────────────────────────────────┘
              ↓
Phase 2.1.3: Provider Workers (4 days)
┌──────────────────────────────────┐
│ Day 1: OllamaWorker              │
│ Day 2: Claude/Copilot/Cursor     │
│ Day 3: GeminiWorker (complex)    │
│ Day 4: CodexWorker (complex)     │
└──────────────────────────────────┘
              ↓
Phase 2.1.4: Testing & Migration (1 day)
┌──────────────────────────────────┐
│ • Unit tests                     │
│ • Integration tests              │
│ • Performance benchmarking       │
│ • Documentation                  │
└──────────────────────────────────┘
              ↓
         COMPLETE ✅
```

---

## 6. Data Flow Comparison

### Bash Daemon
```
Task Created → Redis Queue → BRPOP Loop → Fork Worker
                                              ↓
                                    ai-driver-core.sh
                                              ↓
                                    execute_*_command()
                                              ↓
                                    CLI/API Execution
                                              ↓
                                    command-parser.sh
                                              ↓
                                    Proxy Execution
                                              ↓
                                    Result in Redis
                                              ↓
                                    Worker Exit
```

### TypeScript Worker
```
Task Created → BullMQ Queue → Worker.process(job)
                                       ↓
                              BaseAIWorker.processTask()
                                       ↓
                              Provider.execute()
                                       ↓
                              API/CLI Execution
                                       ↓
                              CommandParser.parse()
                                       ↓
                              Proxy.execute()
                                       ↓
                              Result in Redis (atomic)
                                       ↓
                              Job Complete (worker continues)
```

---

**Key Differences**:
1. **Worker Lifetime**: Bash (short-lived) vs TS (long-lived)
2. **Polling**: Bash (BRPOP loop) vs TS (event-driven)
3. **Concurrency**: Bash (fork) vs TS (BullMQ pool)
4. **Code Reuse**: Bash (30+ includes) vs TS (inheritance)
5. **Type Safety**: Bash (none) vs TS (compile-time checks)
