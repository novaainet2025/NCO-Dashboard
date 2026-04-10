# NCO Learning System API Reference

## Overview

The NCO Learning System provides automatic error pattern detection, prevention rules, and AI provider analytics. All data is stored in SQLite (`db/nco.db`).

## Base URL

```
http://localhost:6260/api/learning
```

## Endpoints

### Health & Status

#### GET /health
Returns system health status and key metrics.

**Response:**
```json
{
  "status": "healthy",
  "tasks24h": 554,
  "failures24h": 218,
  "unresolvedPatterns": 1,
  "activeRules": 0,
  "pendingFeedback": 1,
  "avgRuleEffectiveness": 0,
  "errorsPrevented7d": 0,
  "dbConnected": true,
  "lastChecked": "2026-01-02T09:45:18.882Z"
}
```

#### GET /overview
Returns learning dashboard overview metrics.

**Response:**
```json
{
  "activeRules": 1,
  "detectedPatterns": 67,
  "errorReductionRate": 0,
  "totalTasks": 976,
  "successRate": 34.3,
  "lastUpdated": 1767347320510
}
```

### Provider Analytics

#### GET /provider-summary
Returns AI provider performance summary from SQLite.

**Response:**
```json
{
  "providers": [
    {
      "ai_provider": "gemini",
      "total_tasks": 308,
      "successful_tasks": 118,
      "failed_tasks": 190,
      "success_rate": 38.31,
      "avg_duration_ms": 2032,
      "last_activity": "2026-01-02T09:36:18.780Z"
    }
  ]
}
```

#### GET /stats/provider
Returns provider statistics for a time window.

**Query Parameters:**
- `window`: `24h` | `7d` | `30d` (default: `7d`)

**Response:**
```json
{
  "stats": [
    {
      "provider": "gemini",
      "totalTasks": 100,
      "successRate": 65.0,
      "errorCount": 35,
      "avgDuration": 1500
    }
  ]
}
```

### Patterns & Trends

#### GET /patterns
Returns detected error patterns.

**Query Parameters:**
- `limit`: Number of patterns to return (default: 20)

**Response:**
```json
{
  "patterns": [
    {
      "id": "55bf21d3",
      "fingerprint": "55bf21d3",
      "patternType": "frequency",
      "category": "testing",
      "frequency": 221,
      "confidence": 0.95,
      "providers": ["claude-code", "gemini", "ollama"],
      "lastSeen": "2025-12-11T10:19:25.000Z",
      "samples": ["task-id-1", "task-id-2"]
    }
  ]
}
```

#### GET /stats/trend
Returns error trend data over time.

**Query Parameters:**
- `window`: `24h` | `7d` | `30d`
- `granularity`: `hour` | `day`

**Response:**
```json
{
  "trend": [
    {
      "timestamp": "2026-01-01T00:00:00.000Z",
      "success": 45,
      "failure": 15,
      "total": 60,
      "successRate": 75.0
    }
  ]
}
```

### Write Operations

#### POST /task-records
Records a new task execution.

**Request Body:**
```json
{
  "id": "unique-id",
  "task_id": "task-123",
  "ai_provider": "gemini",
  "task_type": "code-generation",
  "prompt_fingerprint": "abc123",
  "status": "success",
  "duration_ms": 1500,
  "token_count": 100,
  "retry_count": 0
}
```

**Status values:** `success` | `failure` | `partial` | `timeout`

#### POST /error-patterns
Creates a new error pattern.

**Request Body:**
```json
{
  "id": "pattern-id",
  "fingerprint": "hash123",
  "pattern_type": "frequency",
  "error_category": "rate-limit",
  "matcher_config": "{\"regex\": \".*\"}",
  "occurrence_count": 5,
  "confidence_score": 0.85
}
```

#### POST /feedback
Submits user feedback on patterns or rules.

**Request Body:**
```json
{
  "id": "feedback-id",
  "pattern_id": "pattern-123",
  "rule_id": "rule-456",
  "feedback_type": "comment",
  "user_comment": "This pattern is helpful"
}
```

**Feedback types:** `rating` | `correction` | `report_error` | `confirm_success` | `suggest_rule` | `comment`

### Scheduler

#### GET /scheduler
Returns scheduler status and job information.

**Response:**
```json
{
  "status": "running",
  "jobs": [
    {
      "name": "pattern-detection",
      "intervalMs": 300000,
      "lastRun": "2026-01-02T09:45:00.000Z",
      "nextRun": "2026-01-02T09:50:00.000Z",
      "isRunning": false,
      "runCount": 12,
      "errorCount": 0
    }
  ],
  "lastChecked": "2026-01-02T09:45:30.000Z"
}
```

#### POST /scheduler/run
Manually triggers a scheduler job.

**Query Parameters:**
- `job`: Job name (`pattern-detection` | `metrics-aggregation` | `rule-analysis` | `daily-cleanup`)

## React Hooks

```typescript
import {
  useLearningOverview,
  useLearningPatterns,
  useProviderStats,
  useErrorTrend,
  usePreventionRules,
  useLearningDashboard,
  useLearningHealth,
  useLearningScheduler,
  useProviderSummary,
} from '@/hooks/useLearningData';

// Combined hook for all dashboard data
const {
  overview,
  patterns,
  providerStats,
  trendData,
  rules,
  isLoading,
  refetch,
} = useLearningDashboard('7d');

// Health status
const { data: health } = useLearningHealth();

// Provider summary from SQLite
const { data: providers } = useProviderSummary();
```

## Database Schema

### learning_task_records
```sql
CREATE TABLE learning_task_records (
  id TEXT PRIMARY KEY,
  task_id TEXT NOT NULL,
  ai_provider TEXT NOT NULL,
  task_type TEXT,
  prompt_fingerprint TEXT,
  status TEXT CHECK(status IN ('success', 'failure', 'partial', 'timeout')),
  duration_ms INTEGER,
  token_count INTEGER,
  retry_count INTEGER DEFAULT 0,
  error_type TEXT,
  error_code TEXT,
  error_message TEXT,
  error_fingerprint TEXT,
  session_id TEXT,
  workspace_id TEXT,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
```

### learning_error_patterns
```sql
CREATE TABLE learning_error_patterns (
  id TEXT PRIMARY KEY,
  fingerprint TEXT UNIQUE NOT NULL,
  pattern_type TEXT,
  error_category TEXT,
  matcher_config TEXT,
  occurrence_count INTEGER DEFAULT 0,
  confidence_score REAL,
  resolution_status TEXT DEFAULT 'unresolved',
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);
```

## Scheduler Jobs

| Job | Interval | Description |
|-----|----------|-------------|
| pattern-detection | 5 min | Detects recurring error patterns |
| metrics-aggregation | 15 min | Aggregates provider metrics |
| rule-analysis | 30 min | Analyzes rule effectiveness |
| daily-cleanup | 1 hour | Cleans old data (runs once/day) |

---
*Generated: 2026-01-02*
