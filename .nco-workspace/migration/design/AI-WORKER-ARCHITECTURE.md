# AI Worker Architecture Design
**Phase 2.1: ipc-redis Bash Daemon → NCO TypeScript Worker Migration**

**Date**: 2025-11-27
**Status**: Design Document
**Author**: Claude Code

---

## Executive Summary

This document outlines the architecture for migrating 6 AI daemons from bash-based ipc-redis to TypeScript-based NCO workers using BullMQ. The migration preserves existing functionality while modernizing the execution layer.

**Key Findings**:
- All 6 daemons share 90% common architecture (Worker Pool Pattern)
- 10% provider-specific: CLI invocation + API integration
- Migration complexity: **Medium** (standardized architecture simplifies conversion)
- Estimated effort: **5-7 days** (2 days for base + 1 day per provider)

---

## 1. Current Architecture Analysis

### 1.1 Daemon Overview

| Daemon | CLI Path | Model | Timeout | MAX_WORKERS | Special Features |
|--------|----------|-------|---------|-------------|------------------|
| Gemini | `~/.npm-global/bin/gemini` | `gemini-2.0-flash-exp` | 65s | 1 | Function Calling (Native) |
| Codex | `~/.bun/bin/codex` | `gpt-4` | 120s | 1 | OpenAI Function Calling |
| Ollama | HTTP Bridge | `qwen3-coder:30b` | 180s | 5 | Model Caching |
| Claude-Code | `claude` (PATH) | `claude-sonnet-4-5` | 600s | 1 | Weekly Rate Limit |
| Copilot | `/usr/bin/copilot` | Auto | 60s | 1 | GitHub Auth |
| Cursor-Agent | `cursor-agent` | Auto | 180s | 1 | Project Context |

### 1.2 Shared Architecture (Worker Pool Pattern)

All daemons follow this structure:

```bash
# 1. Initialization (lines ~1-250)
- Load 30+ libraries (redis, workspace, MCP, skills, etc.)
- Acquire daemon lock (prevent duplicates)
- Validate WORKSPACE_ID
- Setup logging, PID files

# 2. Worker Pool Functions (~250-500)
clean_dead_workers()      # Remove completed workers
wait_for_worker_slot()    # Block until slot available
process_message_worker()  # Background task processor

# 3. Main Loop (~500-1000+)
while true; do
    clean_dead_workers()
    ALL_QUEUES=$(get_all_workspace_queues "$AI_NAME")
    BRPOP_RESULT=$(redis_cli BRPOP $ALL_QUEUES 1)

    if [ -n "$BRPOP_RESULT" ]; then
        wait_for_worker_slot()
        process_message_worker "$MSG" &
        WORKER_PID=$!
        WORKER_PIDS+=("$WORKER_PID")
    fi

    sleep 0.1-0.5
done
```

### 1.3 Key Library Dependencies

**Core Libraries** (used by all):
- `daemon-env.sh` - PATH setup (node, npm, bun)
- `redis-client.sh` - Redis wrapper
- `workspace-utils.sh` - Multi-workspace support
- `ai-driver-core.sh` - **Centralized task processor**
- `command-parser.sh` - MCP/proxy command execution
- `ai-limit-detector.sh` - Rate limit detection

**Integration Libraries**:
- `mcp-*.sh` - MCP tool integration (12+ files)
- `skill-*.sh` - Skill system (3 files)
- `task-*.sh` - Task Master integration (5 files)

**Lifecycle Libraries**:
- `daemon-lock.sh` - Atomic locking
- `event-publisher.sh` - Lifecycle events
- `ai-heartbeat.sh` - Keepalive monitoring

### 1.4 Provider-Specific Logic

#### Gemini (Lines 324-481)
```bash
execute_gemini_command() {
    # API Mode
    if [ -n "$GEMINI_API_KEY" ]; then
        # 1. Load function declarations (mcp-function-declarations.json)
        # 2. POST to Gemini API with tools
        # 3. If function_call detected, map to MCP, execute, send back
        # 4. Return final text response
    else
        # CLI Fallback
        gemini -p "$system_prompt" <<< "$prompt"
    fi
}
```

#### Codex (Lines 501-643)
```bash
execute_codex_command() {
    if [ -z "$OPENAI_API_KEY" ]; then
        codex exec "$prompt"  # CLI fallback
    else
        # OpenAI Function Calling
        # 1. Load openai-tools-schema.json
        # 2. POST to /v1/chat/completions with tools
        # 3. If tool_calls detected, map to MCP, execute
        # 4. Return combined response
    fi
}
```

#### Ollama (Lines 271-299)
```bash
execute_ollama_command() {
    # Always use HTTP bridge (no CLI)
    bash "$PROJECT_ROOT/lib/ollama-simple-bridge.sh" "$prompt" "$model"
}
```

#### Claude-Code (Lines 305-336)
```bash
execute_claude_code_command() {
    claude -p --model "$CLAUDE_MODEL" "$prompt"
}
```

#### Copilot (Lines 216-255)
```bash
execute_copilot_command() {
    copilot --prompt "$prompt" --allow-all-tools --allow-all-paths
}
```

#### Cursor-Agent (Lines 597-630)
```bash
execute_cursor_agent_command() {
    cursor-agent --print --output-format text "$prompt"
}
```

---

## 2. TypeScript Worker Architecture

### 2.1 Class Hierarchy

```typescript
// Base Abstract Class
abstract class BaseAIWorker {
  protected aiName: string;
  protected model: string;
  protected timeout: number;
  protected redis: RedisClient;
  protected logger: Logger;

  // Lifecycle
  abstract initialize(): Promise<void>;
  abstract execute(prompt: string): Promise<string>;
  abstract cleanup(): Promise<void>;

  // Common Logic (from ai-driver-core.sh)
  async processTask(job: Job): Promise<void> {
    const { taskId, prompt } = job.data;

    // 1. Update status to running
    await this.updateTaskStatus(taskId, 'running', 10);

    // 2. Execute AI command
    const response = await this.execute(prompt);

    // 3. Parse and execute MCP commands
    const augmented = await this.executeMCPCommands(response);

    // 4. Atomic update (CRITICAL for preventing stuck tasks)
    await this.redis.hset(taskId, {
      result: augmented,
      status: 'completed',
      progress: '100',
      completed_at: new Date().toISOString()
    });

    // 5. Publish events
    await this.publishTaskCompleted(taskId);
  }

  // Rate Limit Detection
  protected detectRateLimit(response: string): boolean {
    // Port logic from ai-limit-detector.sh
  }

  // MCP Integration
  protected async executeMCPCommands(response: string): Promise<string> {
    // Port logic from command-parser.sh
  }
}

// Provider Implementations
class GeminiWorker extends BaseAIWorker {
  private apiKey?: string;
  private cliPath: string;

  async execute(prompt: string): Promise<string> {
    if (this.apiKey) {
      return this.executeAPI(prompt);
    } else {
      return this.executeCLI(prompt);
    }
  }

  private async executeAPI(prompt: string): Promise<string> {
    // 1. Load function declarations
    const tools = await this.loadToolsSchema();

    // 2. Call Gemini API
    const response = await fetch('https://generativelanguage.googleapis.com/...', {
      method: 'POST',
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        tools
      })
    });

    // 3. Handle function calls
    if (response.functionCall) {
      const mcpResult = await this.executeMCPTool(response.functionCall);
      // Send result back to Gemini (second API call)
      return this.callGeminiWithResult(prompt, response.functionCall, mcpResult);
    }

    return response.text;
  }

  private async executeCLI(prompt: string): Promise<string> {
    return execPromise(`${this.cliPath} -p "${this.systemPrompt}"`, {
      input: prompt,
      timeout: this.timeout * 1000
    });
  }
}

class CodexWorker extends BaseAIWorker {
  async execute(prompt: string): Promise<string> {
    if (process.env.OPENAI_API_KEY) {
      return this.executeAPI(prompt);
    } else {
      return this.executeCLI(prompt);
    }
  }

  private async executeAPI(prompt: string): Promise<string> {
    const tools = await this.loadOpenAIToolsSchema();

    const response = await openai.chat.completions.create({
      model: this.model,
      messages: [
        { role: 'system', content: this.systemPrompt },
        { role: 'user', content: prompt }
      ],
      tools,
      tool_choice: 'auto'
    });

    if (response.choices[0].message.tool_calls) {
      const mcpResults = await Promise.all(
        response.choices[0].message.tool_calls.map(tc =>
          this.executeMCPTool(tc.function.name, tc.function.arguments)
        )
      );
      return this.formatWithToolResults(response, mcpResults);
    }

    return response.choices[0].message.content;
  }
}

class OllamaWorker extends BaseAIWorker {
  private apiBase: string;

  async execute(prompt: string): Promise<string> {
    const response = await fetch(`${this.apiBase}/api/generate`, {
      method: 'POST',
      body: JSON.stringify({
        model: this.model,
        prompt,
        system: this.systemPrompt,
        stream: false
      })
    });

    return response.response;
  }
}

class ClaudeCodeWorker extends BaseAIWorker {
  async execute(prompt: string): Promise<string> {
    return execPromise(`claude -p --model ${this.model} "${prompt}"`, {
      timeout: this.timeout * 1000
    });
  }
}

class CopilotWorker extends BaseAIWorker {
  async execute(prompt: string): Promise<string> {
    return execPromise(
      `copilot --prompt "${prompt}" --allow-all-tools --allow-all-paths`,
      { timeout: this.timeout * 1000 }
    );
  }
}

class CursorAgentWorker extends BaseAIWorker {
  async execute(prompt: string): Promise<string> {
    return execPromise(
      `cursor-agent --print --output-format text "${prompt}"`,
      { timeout: this.timeout * 1000 }
    );
  }
}
```

### 2.2 BullMQ Integration

```typescript
// Queue Configuration
const queues = {
  gemini: new Queue('ai:gemini', { connection: redisConfig }),
  codex: new Queue('ai:codex', { connection: redisConfig }),
  ollama: new Queue('ai:ollama', { connection: redisConfig }),
  claudeCode: new Queue('ai:claude-code', { connection: redisConfig }),
  copilot: new Queue('ai:copilot', { connection: redisConfig }),
  cursorAgent: new Queue('ai:cursor-agent', { connection: redisConfig })
};

// Worker Configuration
const workers = {
  gemini: new Worker('ai:gemini', async (job) => {
    const worker = new GeminiWorker();
    await worker.initialize();
    await worker.processTask(job);
    await worker.cleanup();
  }, {
    connection: redisConfig,
    concurrency: 1,  // MAX_WORKERS from bash
    limiter: {
      max: 10,
      duration: 60000  // Rate limiting
    }
  }),

  ollama: new Worker('ai:ollama', async (job) => {
    const worker = new OllamaWorker();
    await worker.initialize();
    await worker.processTask(job);
    await worker.cleanup();
  }, {
    connection: redisConfig,
    concurrency: 5  // Higher concurrency for Ollama
  })

  // ... other workers
};
```

### 2.3 Workspace Support

```typescript
// Multi-workspace polling (replaces get_all_workspace_queues)
class WorkspaceManager {
  async getAllQueues(aiName: string): Promise<string[]> {
    const workspaces = await this.redis.keys('*:ai:queue:to:' + aiName);
    return workspaces.map(key => key.replace(/:ai:queue:.*/, ''));
  }

  async pollAllWorkspaces(aiName: string): Promise<Job | null> {
    const queues = await this.getAllQueues(aiName);

    // Use BullMQ's built-in multi-queue polling
    return Promise.race(
      queues.map(ws => this.getQueue(ws, aiName).getNextJob())
    );
  }
}
```

---

## 3. Migration Complexity Assessment

### 3.1 Complexity Matrix

| Component | Lines | Complexity | Migration Effort |
|-----------|-------|------------|------------------|
| **Initialization** | 200-250 | Low | 1 day |
| - Library loading | 100 | Low | Auto (TS imports) |
| - Lock acquisition | 20 | Low | Use `@ipc-redis/lock` |
| - Workspace setup | 50 | Medium | Port from workspace-utils.sh |
| - Logging setup | 30 | Low | Use Winston/Pino |
| **Worker Pool** | 100-150 | Low | Built-in (BullMQ) |
| - Pool management | 50 | Low | BullMQ handles this |
| - Message parsing | 50 | Low | JSON parsing (native) |
| **Main Loop** | 50-100 | Low | Not needed |
| - Queue polling | 30 | Low | BullMQ event-driven |
| - Worker spawning | 20 | Low | BullMQ handles this |
| **AI Execution** | 100-300 | **High** | 2-3 days per provider |
| - API integration | 100 | High | HTTP client + schemas |
| - CLI fallback | 50 | Medium | child_process |
| - Function calling | 150 | High | Complex orchestration |
| **MCP Integration** | 200-400 | **High** | 2 days (shared) |
| - Command parsing | 100 | Medium | Regex + JSON parse |
| - Proxy execution | 200 | High | Port 12+ proxy files |
| - Result injection | 100 | Medium | String manipulation |
| **Libraries** | 500-1000 | Medium | 3 days (shared) |
| - Rate limit detection | 200 | Medium | Pattern matching |
| - Task lifecycle | 300 | Medium | Event publishing |
| **TOTAL** | ~1000/daemon | | **5-7 days** |

### 3.2 Risk Assessment

**High Risk**:
1. **Function Calling** (Gemini/Codex): Complex 2-step API flow
2. **MCP Proxy Files**: 12+ bash files to port (file-proxy, git-proxy, etc.)
3. **Rate Limit Detection**: 100+ regex patterns across providers

**Medium Risk**:
1. **Workspace Management**: Multi-workspace queue discovery
2. **CLI Fallbacks**: Handling missing API keys
3. **System Prompts**: Provider-specific prompt injection

**Low Risk**:
1. **Worker Pool**: BullMQ provides this
2. **Redis Integration**: Native ioredis support
3. **Logging**: Standard Winston/Pino

---

## 4. Implementation Roadmap

### Phase 2.1.1: Foundation (2 days)
- [ ] Create BaseAIWorker abstract class
- [ ] Implement common lifecycle methods
- [ ] Port ai-driver-core.sh logic (processTask)
- [ ] Port ai-limit-detector.sh (rate limit patterns)
- [ ] Setup BullMQ connection and queue infrastructure
- [ ] Implement WorkspaceManager for multi-workspace support

### Phase 2.1.2: MCP Integration (2 days)
- [ ] Port command-parser.sh to TypeScript
- [ ] Implement MCP command block regex parser
- [ ] Port top 5 proxy files:
  - file-proxy.sh (read/write/append/delete)
  - exec-proxy.sh (shell command execution)
  - git-proxy.sh (git operations)
  - task-proxy.sh (task creation)
  - directory-proxy.sh (dir operations)
- [ ] Implement result injection logic
- [ ] Add MCP command execution to BaseAIWorker

### Phase 2.1.3: Provider Workers (1 day each)

**Day 3: Ollama (simplest)**
- [ ] Implement OllamaWorker
- [ ] HTTP API integration (no CLI)
- [ ] Test with existing Ollama server
- [ ] Verify MCP command execution

**Day 4: Claude-Code + Copilot + Cursor-Agent (CLI-only)**
- [ ] Implement ClaudeCodeWorker (CLI)
- [ ] Implement CopilotWorker (CLI)
- [ ] Implement CursorAgentWorker (CLI)
- [ ] Test CLI execution with timeout handling
- [ ] Verify rate limit detection

**Day 5: Gemini (API + Function Calling)**
- [ ] Implement GeminiWorker API mode
- [ ] Load mcp-function-declarations.json
- [ ] Implement 2-step function calling flow
- [ ] Test function → MCP → result injection
- [ ] Implement CLI fallback

**Day 6: Codex (API + OpenAI Function Calling)**
- [ ] Implement CodexWorker API mode
- [ ] Load openai-tools-schema.json
- [ ] Implement OpenAI tool_calls flow
- [ ] Test with OpenAI API
- [ ] Implement CLI fallback

### Phase 2.1.4: Testing & Migration (1 day)
- [ ] Unit tests for each worker
- [ ] Integration tests with NCO task system
- [ ] Performance benchmarking (vs bash daemons)
- [ ] Load testing (concurrent tasks)
- [ ] Documentation updates

---

## 5. File Structure

```
/opt/neural-cli-orchestrator/
├── workers/
│   ├── base/
│   │   ├── BaseAIWorker.ts          # Abstract base class
│   │   ├── WorkspaceManager.ts      # Multi-workspace support
│   │   ├── MCPExecutor.ts           # MCP command execution
│   │   ├── RateLimitDetector.ts     # ai-limit-detector.sh port
│   │   └── SystemPromptInjector.ts  # inject-system-prompt.sh port
│   ├── providers/
│   │   ├── GeminiWorker.ts          # Gemini AI worker
│   │   ├── CodexWorker.ts           # Codex AI worker
│   │   ├── OllamaWorker.ts          # Ollama worker
│   │   ├── ClaudeCodeWorker.ts      # Claude Code worker
│   │   ├── CopilotWorker.ts         # GitHub Copilot worker
│   │   └── CursorAgentWorker.ts     # Cursor Agent worker
│   ├── mcp/
│   │   ├── CommandParser.ts         # command-parser.sh port
│   │   ├── proxies/
│   │   │   ├── FileProxy.ts         # file-proxy.sh port
│   │   │   ├── ExecProxy.ts         # exec-proxy.sh port
│   │   │   ├── GitProxy.ts          # git-proxy.sh port
│   │   │   ├── TaskProxy.ts         # task-proxy.sh port
│   │   │   └── DirectoryProxy.ts    # directory-proxy.sh port
│   │   └── schemas/
│   │       ├── gemini-functions.json
│   │       └── openai-tools.json
│   └── index.ts                     # Worker registration
├── config/
│   ├── workers.json                 # Worker configuration
│   └── bullmq.json                  # BullMQ settings
└── tests/
    ├── unit/                        # Unit tests per worker
    └── integration/                 # NCO integration tests
```

---

## 6. Key Decisions

### 6.1 Why TypeScript?
- Type safety for complex worker logic
- Better IDE support for refactoring
- Easier to test and maintain
- Native async/await for MCP operations

### 6.2 Why BullMQ?
- Built-in worker pool management (replaces bash forking)
- Automatic retries and backoff
- Redis-backed queue persistence
- Event-driven architecture (no polling loops)
- Concurrency control per worker

### 6.3 Migration Strategy
- **Incremental**: One provider at a time
- **Parallel Operation**: Keep bash daemons running during migration
- **A/B Testing**: Route 10% traffic to TS workers initially
- **Rollback Plan**: Keep bash daemons as fallback

### 6.4 Compatibility
- **Same Redis Schema**: No changes to task/queue keys
- **Same Events**: Publish same lifecycle events
- **Same MCP Format**: Compatible with existing command blocks

---

## 7. Success Metrics

### 7.1 Performance
- **Latency**: Task start to completion <= bash daemon baseline
- **Throughput**: >= 90% of bash daemon throughput
- **Memory**: <= 200MB per worker process
- **CPU**: <= 50% baseline per task

### 7.2 Reliability
- **Task Completion Rate**: 99.9% (same as bash)
- **Rate Limit Detection**: 100% accuracy
- **MCP Command Success**: >= 95%
- **Zero Stuck Tasks**: Atomic updates prevent this

### 7.3 Maintainability
- **Test Coverage**: >= 80%
- **Type Coverage**: 100% (strict mode)
- **Documentation**: 100% of public APIs
- **Onboarding Time**: < 2 hours for new developers

---

## 8. Appendix

### 8.1 Bash Daemon Dependencies (Full List)

```bash
# Environment (all daemons)
daemon-env.sh                  # PATH setup
daemon-lock.sh                 # Atomic locking
daemon-registry.sh             # Redis registration
daemon-core.sh                 # Validation utils

# Core (all daemons)
redis-client.sh                # Redis wrapper
workspace-utils.sh             # Multi-workspace
ai-driver-core.sh              # Task processor
command-parser.sh              # MCP parser
ai-limit-detector.sh           # Rate limit
statusbar.sh                   # Status updates
async-task.sh                  # Task management

# Integration (all daemons)
inject-system-prompt.sh        # Prompt injection
mcp-request-parser.sh          # MCP parsing
mcp-response-injector.sh       # Result injection
skill-auto-injector.sh         # Skill system
ai-inter-messaging.sh          # Inter-AI routing

# Lifecycle (all daemons)
event-publisher.sh             # Event bus
ai-heartbeat.sh                # Keepalive
task-recovery-coordinator.sh   # Stuck tasks
worker-heartbeat.sh            # Worker monitoring
stuck-task-detector.sh         # Hung detection

# Provider-specific
gemini-system-prompt.sh        # Gemini only
codex-system-prompt.sh         # Codex only
claude-code-system-prompt.sh   # Claude only
copilot-system-prompt.sh       # Copilot only
cursor-agent-system-prompt.sh  # Cursor only

ollama-simple-bridge.sh        # Ollama only
codex-wrapper.sh               # Codex only
codex-long-response.sh         # Codex only
```

### 8.2 MCP Proxy Files (12 total)

```bash
file-proxy.sh              # read/write/append/delete
directory-proxy.sh         # list/create/delete dirs
exec-proxy.sh              # shell command execution
git-proxy.sh               # git operations
search-proxy.sh            # grep/find operations
task-proxy.sh              # task creation/update
taskmaster-proxy.sh        # Task Master commands
web-proxy.sh               # HTTP requests
mcp-log-issue-proxy.sh     # Issue logging
mcp-desktop-commander-*.sh # 3+ desktop commander proxies
```

### 8.3 Estimated Line Count Reduction

| Component | Bash Lines | TypeScript Lines | Reduction |
|-----------|------------|------------------|-----------|
| Initialization | 250 | 50 | 80% |
| Worker Pool | 150 | 0 (BullMQ) | 100% |
| Main Loop | 100 | 0 (event-driven) | 100% |
| AI Execution | 200 | 150 | 25% |
| MCP Integration | 400 | 300 | 25% |
| Libraries | 500 | 200 | 60% |
| **TOTAL** | **1600** | **700** | **56%** |

---

## 9. Next Steps

1. **Review this design** with team
2. **Create Phase 2.1.1 tracking document**
3. **Setup TypeScript project** in NCO repo
4. **Start with BaseAIWorker** implementation
5. **Port ai-driver-core.sh** as first milestone

---

**Document Status**: Ready for Implementation
**Approval Required**: Team Lead, DevOps Lead
**Risk Level**: Medium (standardized bash architecture reduces risk)
