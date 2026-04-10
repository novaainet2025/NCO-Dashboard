# Cross-Verification API Documentation

## Overview

The Cross-Verification API enables automatic verification of completed tasks by a different AI worker. This ensures code quality and catches issues before they propagate.

**Plugin File:** `/mnt/d/NCO-Dashboard/plugins/vite-cross-verification-plugin.ts`
**Module:** `/mnt/d/NCO-Dashboard/src/lib/cross-verification/`

## Architecture

The Cross-Verification system integrates with:
- **Vite Dev Server:** API middleware for request handling
- **SQLite Database:** Persistent storage in `db/nco.db`
- **Cross-Verification Manager:** Business logic in `src/lib/cross-verification/`

## API Endpoints

All endpoints are prefixed with `/api/cross-verification/`.

### 1. GET /api/cross-verification/queue
**Get Pending Verifications**

Retrieves all verifications currently pending verification.

**Request:**
```bash
curl -X GET http://localhost:6260/api/cross-verification/queue
```

**Response (200 OK):**
```json
{
  "success": true,
  "data": [
    {
      "id": "verify-1704888600000-abc123",
      "taskId": "task-123",
      "originalWorker": "claude-code",
      "verifyingWorker": "gemini",
      "status": "pending",
      "priority": "high",
      "submittedAt": "2026-01-10T14:35:00.000Z",
      "checklist": {
        "compiles": false,
        "lintPasses": false,
        "followsConventions": false,
        "noSecurityIssues": false,
        "accomplishesGoal": false
      },
      "attemptCount": 0,
      "maxAttempts": 3,
      "workspaceId": "NCO-Dashboard"
    }
  ],
  "count": 1
}
```

### 2. GET /api/cross-verification/stats
**Get Verification Statistics**

Retrieves aggregated statistics about all verifications.

**Request:**
```bash
curl -X GET http://localhost:6260/api/cross-verification/stats
```

**Response (200 OK):**
```json
{
  "success": true,
  "data": {
    "total": 42,
    "pending": 5,
    "in_progress": 2,
    "approved": 30,
    "needs_revision": 4,
    "rejected": 1,
    "byPriority": {
      "low": 10,
      "normal": 20,
      "high": 10,
      "urgent": 2
    },
    "byWorker": {
      "gemini": 15,
      "claude-code": 12,
      "aider": 10,
      "ollama": 5
    },
    "averageCompletionTime": 45000,
    "approvalRate": 0.714
  }
}
```

**Statistics Explained:**
- `total`: Total verifications submitted
- `pending`: Waiting for verification
- `in_progress`: Currently being verified
- `approved`: Passed verification
- `needs_revision`: Minor issues found
- `rejected`: Failed verification
- `byPriority`: Count by priority level
- `byWorker`: Count by verifying worker
- `averageCompletionTime`: Average time in milliseconds to complete
- `approvalRate`: Percentage of verifications approved (0-1)

### 3. POST /api/cross-verification/submit
**Submit Task for Verification**

Submits a completed task for verification by a different AI worker.

**Request:**
```bash
curl -X POST http://localhost:6260/api/cross-verification/submit \
  -H "Content-Type: application/json" \
  -d '{
    "taskId": "task-123",
    "originalWorker": "claude-code",
    "verifyingWorker": "gemini",
    "priority": "high",
    "workspaceId": "NCO-Dashboard",
    "maxAttempts": 3
  }'
```

**Request Fields:**
- `taskId` (string, required): Original task ID being verified
- `originalWorker` (string, required): AI provider who completed the task
- `verifyingWorker` (string, optional): AI provider to verify (if not set, will be assigned)
- `priority` (string, optional): `low` | `normal` | `high` | `urgent` (default: `normal`)
- `workspaceId` (string, optional): Workspace ID for isolation
- `maxAttempts` (number, optional): Max verification attempts (default: 3)

**Response (201 Created):**
```json
{
  "success": true,
  "data": {
    "id": "verify-1704888600000-abc123",
    "taskId": "task-123",
    "originalWorker": "claude-code",
    "verifyingWorker": "gemini",
    "status": "pending",
    "priority": "high",
    "submittedAt": "2026-01-10T14:35:00.000Z",
    "checklist": {
      "compiles": false,
      "lintPasses": false,
      "followsConventions": false,
      "noSecurityIssues": false,
      "accomplishesGoal": false
    },
    "attemptCount": 0,
    "maxAttempts": 3,
    "workspaceId": "NCO-Dashboard"
  },
  "message": "Verification submitted successfully"
}
```

### 4. GET /api/cross-verification/:id
**Get Verification by ID**

Retrieves a specific verification by its unique ID.

**Request:**
```bash
curl -X GET http://localhost:6260/api/cross-verification/verify-1704888600000-abc123
```

**Response (200 OK):**
```json
{
  "success": true,
  "data": {
    "id": "verify-1704888600000-abc123",
    "taskId": "task-123",
    "originalWorker": "claude-code",
    "verifyingWorker": "gemini",
    "status": "in_progress",
    "priority": "high",
    "submittedAt": "2026-01-10T14:35:00.000Z",
    "startedAt": "2026-01-10T14:36:00.000Z",
    "checklist": {
      "compiles": false,
      "lintPasses": false,
      "followsConventions": false,
      "noSecurityIssues": false,
      "accomplishesGoal": false
    },
    "attemptCount": 1,
    "maxAttempts": 3,
    "workspaceId": "NCO-Dashboard"
  }
}
```

**Error Response (404 Not Found):**
```json
{
  "success": false,
  "error": "Verification not found"
}
```

### 5. GET /api/cross-verification/task/:taskId
**Get Verification by Task ID**

Retrieves the verification record for a specific task.

**Request:**
```bash
curl -X GET http://localhost:6260/api/cross-verification/task/task-123
```

**Response (200 OK):**
```json
{
  "success": true,
  "data": {
    "id": "verify-1704888600000-abc123",
    "taskId": "task-123",
    "originalWorker": "claude-code",
    "verifyingWorker": "gemini",
    "status": "approved",
    "priority": "high",
    "submittedAt": "2026-01-10T14:35:00.000Z",
    "startedAt": "2026-01-10T14:36:00.000Z",
    "completedAt": "2026-01-10T14:50:00.000Z",
    "feedback": "Code quality is excellent, all checks pass.",
    "checklist": {
      "compiles": true,
      "lintPasses": true,
      "followsConventions": true,
      "noSecurityIssues": true,
      "accomplishesGoal": true
    },
    "attemptCount": 1,
    "maxAttempts": 3,
    "workspaceId": "NCO-Dashboard"
  },
  "message": "Verification found"
}
```

**Response (No Verification):**
```json
{
  "success": true,
  "data": null,
  "message": "No verification found for this task"
}
```

### 6. POST /api/cross-verification/:id/approve
**Approve Verification**

Marks a verification as approved.

**Request:**
```bash
curl -X POST http://localhost:6260/api/cross-verification/verify-1704888600000-abc123/approve \
  -H "Content-Type: application/json" \
  -d '{
    "feedback": "Code quality is excellent, all checks pass."
  }'
```

**Request Fields:**
- `feedback` (string, optional): Verifier feedback

**Response (200 OK):**
```json
{
  "success": true,
  "data": {
    "id": "verify-1704888600000-abc123",
    "taskId": "task-123",
    "originalWorker": "claude-code",
    "verifyingWorker": "gemini",
    "status": "approved",
    "priority": "high",
    "submittedAt": "2026-01-10T14:35:00.000Z",
    "startedAt": "2026-01-10T14:36:00.000Z",
    "completedAt": "2026-01-10T14:50:00.000Z",
    "feedback": "Code quality is excellent, all checks pass.",
    "checklist": {
      "compiles": true,
      "lintPasses": true,
      "followsConventions": true,
      "noSecurityIssues": true,
      "accomplishesGoal": true
    },
    "attemptCount": 1,
    "maxAttempts": 3,
    "workspaceId": "NCO-Dashboard"
  },
  "message": "Verification approved"
}
```

### 7. POST /api/cross-verification/:id/reject
**Reject Verification**

Marks a verification as rejected with a reason.

**Request:**
```bash
curl -X POST http://localhost:6260/api/cross-verification/verify-1704888600000-abc123/reject \
  -H "Content-Type: application/json" \
  -d '{
    "feedback": "Code does not compile due to TypeScript errors.",
    "reason": "compile_error"
  }'
```

**Request Fields:**
- `feedback` (string, optional): Rejection feedback
- `reason` (string, optional): Rejection reason code
  - `compile_error`: Code fails to compile
  - `lint_failure`: Lint checks fail
  - `convention_violation`: Does not follow project conventions
  - `security_issue`: Security vulnerabilities detected
  - `goal_not_achieved`: Does not accomplish the task goal
  - Other string values accepted

**Response (200 OK):**
```json
{
  "success": true,
  "data": {
    "id": "verify-1704888600000-abc123",
    "taskId": "task-123",
    "originalWorker": "claude-code",
    "verifyingWorker": "gemini",
    "status": "rejected",
    "priority": "high",
    "submittedAt": "2026-01-10T14:35:00.000Z",
    "startedAt": "2026-01-10T14:36:00.000Z",
    "completedAt": "2026-01-10T14:50:00.000Z",
    "feedback": "Code does not compile due to TypeScript errors.",
    "rejectionReason": "compile_error",
    "checklist": {
      "compiles": false,
      "lintPasses": false,
      "followsConventions": false,
      "noSecurityIssues": false,
      "accomplishesGoal": false
    },
    "attemptCount": 1,
    "maxAttempts": 3,
    "workspaceId": "NCO-Dashboard"
  },
  "message": "Verification rejected"
}
```

### 8. GET /api/cross-verification/worker/:worker
**Get Verifications by Worker**

Retrieves all verifications assigned to a specific verifying worker.

**Request:**
```bash
curl -X GET http://localhost:6260/api/cross-verification/worker/gemini
```

**Response (200 OK):**
```json
{
  "success": true,
  "data": [
    {
      "id": "verify-1704888600000-abc123",
      "taskId": "task-123",
      "originalWorker": "claude-code",
      "verifyingWorker": "gemini",
      "status": "approved",
      "priority": "high",
      "submittedAt": "2026-01-10T14:35:00.000Z",
      "startedAt": "2026-01-10T14:36:00.000Z",
      "completedAt": "2026-01-10T14:50:00.000Z",
      "feedback": "Code quality is excellent.",
      "checklist": {
        "compiles": true,
        "lintPasses": true,
        "followsConventions": true,
        "noSecurityIssues": true,
        "accomplishesGoal": true
      },
      "attemptCount": 1,
      "maxAttempts": 3,
      "workspaceId": "NCO-Dashboard"
    }
  ],
  "count": 1
}
```

## Data Models

### CrossVerification Object

```typescript
interface CrossVerification {
  // Identifiers
  id: string;                    // Unique verification ID (verify-{timestamp}-{random})
  taskId: string;                // Original task ID being verified

  // Workers
  originalWorker: string;        // AI provider who completed the task
  verifyingWorker: string;       // AI provider performing verification

  // Status
  status: 'pending' | 'in_progress' | 'approved' | 'needs_revision' | 'rejected';
  priority: 'low' | 'normal' | 'high' | 'urgent';

  // Timeline
  submittedAt: string;           // ISO 8601 timestamp
  startedAt?: string;            // Optional start time
  completedAt?: string;          // Optional completion time

  // Results
  feedback?: string;             // Verifier feedback
  checklist: {
    compiles: boolean;           // Code compiles without errors
    lintPasses: boolean;         // Lint checks pass
    followsConventions: boolean; // Follows project conventions
    noSecurityIssues: boolean;   // No security vulnerabilities
    accomplishesGoal: boolean;   // Accomplishes task goal
  };
  rejectionReason?: string;      // Reason if rejected

  // Tracking
  attemptCount: number;          // Number of verification attempts
  maxAttempts: number;           // Maximum allowed attempts

  // Isolation
  workspaceId?: string;          // Workspace for isolation
}
```

### QueueStats Object

```typescript
interface QueueStats {
  total: number;                 // Total verifications
  pending: number;               // Pending status count
  in_progress: number;           // In progress count
  approved: number;              // Approved count
  needs_revision: number;        // Needs revision count
  rejected: number;              // Rejected count

  byPriority: {
    low: number;
    normal: number;
    high: number;
    urgent: number;
  };

  byWorker: {
    [worker: string]: number;    // Count by verifying worker
  };

  averageCompletionTime: number; // Milliseconds to complete
  approvalRate: number;          // 0-1 (percentage approved)
}
```

## Usage Examples

### TypeScript Integration

```typescript
import { submitForVerification, getVerificationForTask } from '@/lib/cross-verification';

// Submit task for verification
const verification = submitForVerification({
  taskId: 'task-123',
  originalWorker: 'claude-code',
  priority: 'high',
});

// Get verification status
const status = getVerificationForTask('task-123');
if (status?.status === 'approved') {
  console.log('Task verified!');
}
```

### API Integration

```javascript
// Submit verification via API
const response = await fetch('/api/cross-verification/submit', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    taskId: 'task-123',
    originalWorker: 'claude-code',
    verifyingWorker: 'gemini',
    priority: 'high',
  }),
});

const { data } = await response.json();
console.log('Verification ID:', data.id);

// Poll verification status
const statusResponse = await fetch(`/api/cross-verification/${data.id}`);
const { data: verification } = await statusResponse.json();
console.log('Status:', verification.status);
```

## Database Schema

The plugin uses SQLite table `cross_verifications`:

```sql
CREATE TABLE cross_verifications (
  id TEXT PRIMARY KEY,
  task_id TEXT NOT NULL,
  original_worker TEXT NOT NULL,
  verifying_worker TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  priority TEXT NOT NULL DEFAULT 'normal',
  submitted_at TEXT NOT NULL,
  started_at TEXT,
  completed_at TEXT,
  feedback TEXT,
  checklist TEXT,
  rejection_reason TEXT,
  attempt_count INTEGER NOT NULL DEFAULT 0,
  max_attempts INTEGER NOT NULL DEFAULT 3,
  workspace_id TEXT
);
```

## Error Responses

All error responses follow this format:

```json
{
  "success": false,
  "error": "Description of the error"
}
```

### Status Codes

- `200 OK`: Successful GET, POST with completion
- `201 Created`: POST submission created
- `400 Bad Request`: Invalid request payload
- `404 Not Found`: Resource not found
- `500 Internal Server Error`: Server error

## Integration Points

### With Task System

When a task completes, integrate with:
```typescript
const verification = submitForVerification({
  taskId: task.id,
  originalWorker: task.assignedTo,
  priority: task.priority,
  workspaceId: task.workspaceId,
});
```

### With Learning System

Verification results can be used to train the learning system:
```typescript
const verification = getVerificationForTask(taskId);
if (verification?.status === 'rejected') {
  // Record failure pattern
  recordErrorPattern(verification.rejectionReason);
}
```

### With Notification System

Listen for verification events:
```typescript
verificationManager.on('approved', (event) => {
  notifyWorker(event.verification.originalWorker, 'Your task was approved!');
});

verificationManager.on('rejected', (event) => {
  notifyWorker(event.verification.originalWorker, 'Your task needs revision', event.verification.feedback);
});
```

## Performance Considerations

- Verifications are stored in SQLite for persistence
- Query performance is optimized with proper indexing on:
  - `id` (primary key)
  - `task_id`
  - `status`
  - `verifying_worker`
  - `submitted_at` (for time-based queries)

- Statistics calculation scans all verifications but is fast for <10k records

## Security Considerations

- All inputs are validated before database insertion
- No SQL injection possible (parameterized queries)
- Worker names should be validated against known AI providers
- Workspace isolation prevents cross-workspace access (recommended for production)

## Future Enhancements

- Pagination support for large queues
- Filtering by date range
- Webhook notifications on status change
- Verification history/audit trail
- Priority-based queue ordering
- Automatic re-assignment on max attempts
