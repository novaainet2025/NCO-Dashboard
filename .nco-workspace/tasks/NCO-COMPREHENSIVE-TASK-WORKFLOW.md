# NCO Comprehensive Task Workflow

**Created**: 2025-11-29
**Status**: Active
**Version**: 1.0

---

## Executive Summary

NCO Dashboard 프로젝트의 완벽한 태스크 워크플로우입니다.
이 워크플로우는 NCO-ONLY 아키텍처를 준수하며, 모든 작업이 NCO 백엔드만을 사용합니다.

**Critical Rule**: IPC-Redis (Port 8080) 사용 금지 - CRITICAL-001 참조

---

## 1. Architecture Overview

```
┌─────────────────────────────────────────────────────────────────────┐
│                        NCO Dashboard                                │
│                     (localhost:6260)                                │
├─────────────────────────────────────────────────────────────────────┤
│  React App                                                          │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐                 │
│  │   Pages     │  │  Components │  │    Hooks    │                 │
│  │             │  │             │  │             │                 │
│  │ - Home      │  │ - Chat      │  │ - useNCOTask│                 │
│  │ - Chat      │  │ - Status    │  │ - useDaemon │                 │
│  │ - Monitoring│  │ - Terminal  │  │ - useHealth │                 │
│  └─────────────┘  └─────────────┘  └─────────────┘                 │
│                          │                                          │
│                    ┌─────┴─────┐                                    │
│                    │  API Layer │                                   │
│                    │ nco-client │                                   │
│                    └─────┬─────┘                                    │
└──────────────────────────┼──────────────────────────────────────────┘
                           │
           ┌───────────────┴───────────────┐
           │       Vite Proxy              │
           │  /api/* → localhost:6200      │
           │  /ws/*  → localhost:6201      │
           └───────────────┬───────────────┘
                           │
    ┌──────────────────────┼──────────────────────┐
    │                      │                      │
    ▼                      ▼                      ▼
┌───────────────┐  ┌───────────────┐  ┌───────────────┐
│ NCO Gateway   │  │ NCO WebSocket │  │ NCO Engine    │
│ (Port 3000)   │  │ (Port 3001)   │  │ (BullMQ)      │
│               │  │               │  │               │
│ - /api/tasks  │  │ - /ws/daemon  │  │ - 6 Queues    │
│ - /api/queues │  │ - /ws/stream  │  │ - 6 Workers   │
│ - /api/chat   │  │ - /nco-ws     │  │ - Rate Limit  │
│ - /health     │  │               │  │               │
└───────────────┘  └───────────────┘  └───────────────┘
```

---

## 2. Task Submission Workflow

### 2.1 Single Provider Task

```typescript
// Submit task to single AI provider
const submitTask = async (provider: AIProvider, prompt: string) => {
  const response = await fetch('/api/tasks', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ai: provider, prompt })
  });
  return response.json();
};
```

### 2.2 Multi-Provider Task (Parallel)

```typescript
// Submit to multiple providers simultaneously
const submitParallelTasks = async (providers: AIProvider[], prompt: string) => {
  const tasks = providers.map(ai =>
    fetch('/api/tasks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ai, prompt })
    })
  );
  return Promise.all(tasks);
};
```

### 2.3 Task Priority Levels

| Priority | Use Case | Queue Position |
|----------|----------|----------------|
| `urgent` | Critical fixes | Front |
| `high` | Important features | After urgent |
| `normal` | Regular tasks | FIFO |
| `low` | Background tasks | End |

---

## 3. AI Provider Configuration

### 3.1 Supported Providers

| Provider | Queue Name | Rate Limit | Cooldown |
|----------|-----------|------------|----------|
| `gemini` | `nco-gemini` | 60/min | 1min |
| `codex` | `nco-codex` | 100/min | 1min |
| `ollama` | `nco-ollama` | Unlimited | N/A |
| `claude-code` | `nco-claude-code` | Plan-based | 10min |
| `copilot` | `nco-copilot` | Premium | 10min |
| `cursor-agent` | `nco-cursor-agent` | Subscription | 5min |

### 3.2 Provider Selection Strategy

```typescript
const selectOptimalProvider = (taskType: string): AIProvider => {
  switch (taskType) {
    case 'code-generation':
      return 'claude-code';
    case 'quick-analysis':
      return 'gemini';
    case 'local-processing':
      return 'ollama';
    case 'code-completion':
      return 'copilot';
    default:
      return 'gemini';
  }
};
```

---

## 4. Real-time Streaming Workflow

### 4.1 WebSocket Connection

```typescript
// Connect to NCO WebSocket
const ws = new WebSocket('ws://localhost:6201/ws/daemon-status');

ws.onmessage = (event) => {
  const data = JSON.parse(event.data);
  // Handle daemon status updates
  updateDaemonStatus(data);
};
```

### 4.2 Streaming Events

| Event | Description | Handler |
|-------|-------------|---------|
| `daemon:status` | Daemon health update | Update status panel |
| `task:progress` | Task progress | Update progress bar |
| `task:complete` | Task finished | Show result |
| `task:error` | Task failed | Show error, log issue |
| `rate:limit` | Rate limited | Show cooldown timer |

---

## 5. Error Handling Workflow

### 5.1 Auto-Retry Logic

```typescript
const executeWithRetry = async (
  task: Task,
  maxRetries: number = 3
): Promise<TaskResult> => {
  for (let i = 0; i < maxRetries; i++) {
    try {
      return await submitTask(task);
    } catch (error) {
      if (isRateLimitError(error)) {
        await waitForCooldown(error.cooldownMs);
        continue;
      }
      if (i === maxRetries - 1) throw error;
      await delay(1000 * (i + 1)); // Exponential backoff
    }
  }
};
```

### 5.2 Error Classification

| Error Type | Action | Auto-Log |
|------------|--------|----------|
| `rate_limit` | Wait cooldown | Yes (medium) |
| `network_error` | Retry 3x | Yes (high) |
| `provider_error` | Switch provider | Yes (high) |
| `timeout` | Extend timeout | Yes (medium) |
| `validation` | Fix input | No |

---

## 6. Monitoring Workflow

### 6.1 Health Check Endpoints

```bash
# NCO Gateway Health
GET /health
Response: {"status":"ok","engine":"running"}

# Provider Status
GET /api/rate-limits
Response: { "gemini": {...}, "codex": {...}, ... }

# Queue Status
GET /api/queues
Response: { "nco-gemini": {...}, ... }
```

### 6.2 Dashboard Monitoring Pages

| Page | URL | Purpose |
|------|-----|---------|
| Overview | `/` | System health summary |
| Chat | `/chat` | AI interaction |
| Monitoring | `/monitoring` | Detailed metrics |
| Issues | `/monitoring?tab=issues` | Issue log viewer |

---

## 7. Issue Logging Workflow

### 7.1 Auto-Logging Conditions

| Condition | Severity | Action |
|-----------|----------|--------|
| Task failure | high | Log + notify |
| Rate limit (429) | medium | Log + cooldown |
| Network error | high | Log + retry |
| Daemon crash | critical | Log + restart |
| 3+ consecutive failures | high | Log + alert |

### 7.2 Manual Logging

```typescript
import { issueLogger } from '@/lib/issue-logger';

// Log critical issue
await issueLogger.logCritical('System Error', 'Details', {
  affectedComponents: ['API'],
});

// Log knowledge/tip
await issueLogger.logKnowledge('Discovered Workaround', 'Solution details', {
  tags: ['tip', 'performance'],
});
```

---

## 8. Verification Workflow

### 8.1 Pre-Deployment Checklist

- [ ] Run `npm run build` - TypeScript check
- [ ] Run `npm run lint` - ESLint check
- [ ] Run `npm run test` - Playwright tests
- [ ] Verify no 8080 references in code
- [ ] Test all 6 AI providers
- [ ] Check WebSocket connectivity
- [ ] Validate rate limit handling

### 8.2 Multi-Agent Verification

Use Task tool with multiple agents for comprehensive verification:

```
Agent Categories:
1-10:  Infrastructure verification
11-20: API endpoint testing
21-30: Component verification
31-40: Provider adapter testing
41-50: Security & compliance
51-56: Final integration tests
```

---

## 9. Continuous Compliance

### 9.1 NCO-Only Rule Enforcement

```bash
# Check for forbidden port references
grep -r "8080" src/ --include="*.ts" --include="*.tsx"
# Must return: 0 results

# Verify proxy configuration
grep "localhost:6200\|localhost:6201" vite.config.ts
# Must return: All proxy routes
```

### 9.2 Automated Monitoring

```typescript
// Runtime port check
const validateEndpoint = (url: string): boolean => {
  if (url.includes(':8080')) {
    issueLogger.logCritical('NCO-ONLY Violation', `Blocked: ${url}`);
    return false;
  }
  return true;
};
```

---

## 10. Quick Reference

### Ports

| Service | Port | Status |
|---------|------|--------|
| NCO Gateway | 3000 | ✅ Required |
| NCO WebSocket | 3001 | ✅ Required |
| Dashboard (Dev) | 5173 | ✅ Active |
| IPC-Redis | 8080 | ❌ **FORBIDDEN** |

### Commands

```bash
# Start Dashboard
npm run dev

# Build for production
npm run build

# Run tests
npm run test

# Check compliance
grep -r "8080" src/
```

### API Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/health` | GET | System health |
| `/api/tasks` | POST | Submit task |
| `/api/tasks/:id` | GET | Task status |
| `/api/rate-limits` | GET | Rate limits |
| `/api/queues` | GET | Queue status |
| `/api/chat/ais` | GET | Provider list |

---

## Related Documents

- `CRITICAL-001-NCO-ONLY-RULE.md` - NCO-Only enforcement rule
- `NCO-CENTRALIZATION-MASTER-PLAN.md` - Architecture plan
- `CLAUDE.md` - Project guidelines
- `MCP-INTEGRATION-GUIDE.md` - MCP integration

---

**이 워크플로우는 NCO-ONLY 아키텍처를 준수합니다.**
**IPC-Redis (Port 8080) 사용은 절대 금지됩니다.**
