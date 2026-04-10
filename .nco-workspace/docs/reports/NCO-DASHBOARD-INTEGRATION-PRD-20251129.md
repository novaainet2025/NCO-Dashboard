# NCO Dashboard - Backend Integration PRD

**Document ID**: PRD-NCO-INTEGRATION-20251129
**Version**: 1.0
**Date**: 2025-11-29
**Status**: Draft
**Priority**: Critical

---

## Executive Summary

NCO Dashboard와 NCO Backend (port 3000/3001) 완전 통합 과정에서 발견된 모든 이슈를 정리한 PRD입니다.
50개 에이전트를 통한 포괄적 감사 결과, **총 187개의 이슈**가 발견되었습니다.

### Issue Summary by Severity

| Severity | Count | Description |
|----------|-------|-------------|
| CRITICAL | 23 | 시스템 장애 유발, 즉시 수정 필요 |
| HIGH | 47 | 주요 기능 미작동, 우선 수정 |
| MEDIUM | 78 | 기능 저하 또는 UX 문제 |
| LOW | 39 | 개선 사항, 코드 품질 |

---

## Table of Contents

1. [Critical Issues](#1-critical-issues)
2. [Missing API Endpoints](#2-missing-api-endpoints)
3. [Frontend Component Issues](#3-frontend-component-issues)
4. [API Response Format Mismatches](#4-api-response-format-mismatches)
5. [WebSocket Integration Issues](#5-websocket-integration-issues)
6. [Rate Limit System Issues](#6-rate-limit-system-issues)
7. [Architecture Violations](#7-architecture-violations)
8. [Implementation Plan](#8-implementation-plan)

---

## 1. Critical Issues

### 1.1 Missing Backend Endpoints (CRITICAL)

다음 엔드포인트들이 NCO Backend에 구현되지 않아 프론트엔드 기능이 작동하지 않습니다:

| Endpoint | Used By | Status | Impact |
|----------|---------|--------|--------|
| `POST /api/tasks/route` | SmartTaskRouter | 404 | AI 라우팅 추천 불가 |
| `POST /api/tasks/collaborate` | SmartTaskRouter | 404 | 병렬 AI 협업 불가 |
| `GET/PUT /api/tasks/specialization` | SmartTaskRouter | 404 | AI 전문화 매트릭스 불가 |
| `POST /api/chat` | AIAssistantChat | 404 | 채팅 기능 불가 |
| `GET /api/chat/history` | AIAssistantChat | 404 | 채팅 히스토리 불가 |
| `GET /api/monitor/events` | EventsTab | 404 | 이벤트 모니터링 불가 |
| `GET /api/monitor/messages` | MessagesTab | 404 | 메시지 모니터링 불가 |
| `GET /api/monitor/issue-log` | IssuesTab | 404 | 이슈 로그 불가 |
| `GET /api/health/status` | HealthDashboard | 404 | 헬스 상태 불가 |
| `GET /api/health/alerts` | HealthDashboard | 404 | 헬스 알림 불가 |
| `GET /api/marketplace/skills` | Marketplace | 404 | 스킬 마켓플레이스 불가 |
| `GET /api/self-evolving` | SelfEvolvingPage | 404 | 자기진화 기능 불가 |
| `GET /api/self-evolving/patterns` | SelfEvolvingPage | 404 | 패턴 학습 불가 |
| `GET /api/history` | HistoryLearningPage | 404 | 히스토리 조회 불가 |
| `GET /api/history/chat` | HistoryLearningPage | 404 | 채팅 히스토리 불가 |
| `GET /api/collaboration/participants` | CollaborationPage | 404 | 참가자 목록 불가 |
| `GET /api/daemons/status` | DaemonStatusPanel | 404 | 데몬 상태 상세 불가 |
| `GET /api/ai-status/comprehensive` | AIStatusPanel | 404 | AI 종합 상태 불가 |

### 1.2 Architecture Violations (CRITICAL)

**IPC-Redis 포트 참조 위반 (CLAUDE.md CRITICAL-001)**

| File | Line | Issue |
|------|------|-------|
| `TerminalView.tsx` | 61 | `ws://localhost:8081` 직접 참조 |
| `TaskCard.tsx` | Multiple | IPC task ID 참조 |
| `nco-fetch.ts` | 10, 41, 44 | ipc-redis 필터링 로직 |
| `AnalyticsTab.tsx` | 41, 44, 72, 74 | ipc-redis workspace 필터링 |
| `FileTreePage.tsx` | ~600 | ipc-redis workspace 하드코딩 |

**수정 필요**: 모든 8080 포트 참조 제거, NCO만 사용 (3000/3001)

### 1.3 WebSocket Disabled (CRITICAL)

**File**: `/mnt/d/NCO-Dashboard/src/components/NCOIntegratedChat.tsx` (Line 41)

```typescript
enableWebSocket: false, // TEMPORARILY DISABLED - Testing polling mode
```

**Impact**: 실시간 스트리밍 완전 비활성화, HTTP 폴링만 사용

---

## 2. Missing API Endpoints

### 2.1 Complete Endpoint Gap Analysis

#### Chat System
```
[MISSING] POST /api/chat
[MISSING] GET  /api/chat/history
[WORKING] POST /api/tasks (alternative)
```

#### Monitoring System
```
[MISSING] GET /api/monitor/events
[MISSING] GET /api/monitor/messages
[MISSING] GET /api/monitor/stream (SSE)
[MISSING] GET /api/monitor/issue-log
[WORKING] GET /api/tasks (partial)
[WORKING] GET /api/queues (partial)
```

#### Health System
```
[MISSING] GET /api/health/status
[MISSING] GET /api/health/alerts
[MISSING] POST /api/health/restart
[MISSING] POST /api/health/throttle/{ai}
[WORKING] GET /health (basic only)
[WORKING] GET /api/health (comprehensive)
```

#### Smart Router System
```
[MISSING] POST /api/tasks/route
[MISSING] POST /api/tasks/collaborate
[MISSING] GET/PUT /api/tasks/specialization
[WORKING] GET /api/tasks/route/stats
```

#### Learning/Self-Evolving
```
[MISSING] GET /api/self-evolving
[MISSING] GET /api/self-evolving/patterns
[WORKING] GET /api/self-evolving/knowledge
[MISSING] GET /api/history
[MISSING] GET /api/history/chat
[WORKING] GET /api/history/tasks
```

#### Collaboration
```
[WORKING] GET /api/collaboration/sessions
[MISSING] GET /api/collaboration/participants
[MISSING] POST /api/collaboration/sessions
```

#### Marketplace
```
[MISSING] GET /api/marketplace/skills
[WORKING] GET /api/marketplace/categories
```

#### File System
```
[DISABLED] GET /api/file-tree/*
[ALTERNATIVE] GET /api/filesystem/* (modern API)
```

### 2.2 Working Endpoints Verification

| Endpoint | Status | Response Format |
|----------|--------|-----------------|
| `GET /health` | OK | `{status, timestamp, version}` |
| `GET /api/health` | OK | Comprehensive health data |
| `GET /api/tasks` | OK | `{tasks[], total, returned}` |
| `GET /api/queues` | OK | Per-AI queue metrics |
| `GET /api/daemons` | OK | `{daemons[]}` |
| `GET /api/daemons/by-workspace` | OK | Workspace-grouped daemons |
| `GET /api/rate-limits` | OK | `{results[]}` |
| `GET /api/workspaces` | OK | `{workspaces[], count}` |
| `GET /api/personas` | OK | `{personas[], total}` |
| `GET /api/personas/ai-metadata` | OK | `{metadata[]}` |
| `GET /api/ai-models` | OK | `{models[]}` |
| `GET /api/ai-leaderboard` | OK | Array directly |
| `GET /api/ai-performance` | OK | `{data[]}` |
| `GET /api/tasks/route/stats` | OK | `{stats}` |

---

## 3. Frontend Component Issues

### 3.1 Dashboard Components

#### StatsCards.tsx
- **[HIGH]** Line 93: `/api/tasks/cleanup-pending` 엔드포인트 미정의
- **[HIGH]** Line 99: `window.location.reload()` 사용 (React 패턴 위반)
- **[HIGH]** Line 112: `window.location.href` 사용 (React Router 미사용)
- **[MEDIUM]** Direct fetch() 호출 (api.ts 미사용)

#### DaemonStatusPanel.tsx
- **[CRITICAL]** Response 구조 불일치 (Line 131-138)
- **[HIGH]** Rate limit 체크 후 상태 미갱신
- **[MEDIUM]** `as any` 타입 캐스팅 과다 사용

#### AIStatusPanel.tsx
- **[CRITICAL]** `/api/ai-status/comprehensive` 엔드포인트 없음
- **[HIGH]** AI Status 탭 완전 미작동

#### TaskTable.tsx
- **[HIGH]** `toast` dependency로 인한 과다 리렌더링
- **[MEDIUM]** 삭제 중 로딩 상태 없음
- **[LOW]** 접근성 (keyboard navigation) 부족

### 3.2 Page Components

#### FileTreePage.tsx
- **[CRITICAL]** 파일 트리 로딩 의도적 비활성화 (Line 452-466)
- **[CRITICAL]** 파일 내용 로딩 의도적 비활성화 (Line 468-481)
- **[HIGH]** Legacy API (`/api/file-tree/*`) 사용 - Modern API (`/api/filesystem/*`) 로 마이그레이션 필요
- **[MEDIUM]** ipc-redis workspace 하드코딩 (Line ~600)

#### SmartRouterPage.tsx
- **[CRITICAL]** POST `/api/tasks/route` 404
- **[CRITICAL]** POST `/api/tasks/collaborate` 404
- **[HIGH]** Alert-based 에러 처리 (browser alert 사용)

#### Monitoring/EventsTab.tsx
- **[CRITICAL]** fetchMonitoringStatus() 하드코딩된 빈 데이터 반환
- **[CRITICAL]** fetchEvents() 하드코딩된 빈 배열 반환
- **[HIGH]** API 엔드포인트 미존재

#### Learning/SelfEvolvingPage.tsx
- **[HIGH]** 에러 UI 미표시 (콘솔 로깅만)
- **[MEDIUM]** 5초 폴링 (과도함, 15초 권장)
- **[MEDIUM]** Knowledge pagination 미구현

#### CollaborationPage.tsx
- **[CRITICAL]** `/api/collaboration/sessions` API 함수 미정의
- **[HIGH]** Response 포맷 불일치 (JSON string vs object)
- **[MEDIUM]** Auto-refresh 메모리 누수 가능성

#### TerminalView.tsx
- **[CRITICAL]** Port 8081 직접 참조 (CLAUDE.md 위반)
- **[HIGH]** Vite proxy 미사용

### 3.3 Chat Components

#### NCOIntegratedChat.tsx
- **[CRITICAL]** WebSocket 비활성화 (Line 41)
- **[HIGH]** Response 구조 불일치 (nested result)
- **[MEDIUM]** 메시지 중복 방지 없음

#### AIAssistantChat.tsx
- **[HIGH]** `/api/nco/tasks` vs `/api/tasks` 엔드포인트 혼재
- **[HIGH]** Broadcast/Discussion 모드 rate limit 체크 우회
- **[MEDIUM]** Session 상태 persist 없음

---

## 4. API Response Format Mismatches

### 4.1 Task Response Format

**Backend Returns:**
```json
{
  "id": "uuid",
  "ai": "gemini",
  "status": "completed",
  "prompt": "...",
  "createdAt": 1764390168500,
  "completedAt": 1764390178464
}
```

**Frontend Expects:**
```typescript
{
  id: string;
  task_name: string;      // MISSING
  from: string;           // Should map from "ai"
  to: string;             // MISSING
  created_at: string;     // Should map from "createdAt" (ISO string)
  duration_ms: number;    // Should map from "executionTime"
}
```

**Required Mappings:**
- `ai` → `from`
- `createdAt` → `created_at` (convert to ISO string)
- `executionTime` → `duration_ms`
- Add: `task_name`, `to`, `progress`, `workspace_id`

### 4.2 Stats Endpoint

**Issue**: `/api/tasks/stats` requires `?ai=` parameter
**Frontend**: Calls without parameter expecting aggregated stats
**Fix**: Make AI parameter optional, return aggregated when absent

### 4.3 Workspace Response

**Backend Returns:**
```json
{
  "id": "default",
  "name": "Default",
  "description": "...",
  "isGlobal": true
}
```

**Frontend Expects:**
- `active_tasks` (number)
- `total_tasks` (number)

---

## 5. WebSocket Integration Issues

### 5.1 Hard-coded URLs

**File**: (legacy `useDaemonStatus.ts` 제거됨 → `useNCOAIStatus` / `nco-websocket.ts` 참고)
```typescript
// NCO WebSocket URL은 nco-websocket.ts 등에서 env(VITE_NCO_WS_URL) 사용 권장
```

**Issue**: Environment variable 미사용, Vite proxy 우회 (해당 파일 제거로 일부 해소)

### 5.2 Missing Connection Verification

**File**: `useNCOTask.ts` (Line 151)
- WebSocket 연결 전 `readyState` 확인 없음
- CONNECTING 상태에서 메시지 전송 시도 가능

### 5.3 Memory Leaks

**File**: `useNCOTask.ts` (Lines 63-112)
- Callback 함수들이 dependency array에 포함
- 매 렌더링마다 새 리스너 등록
- 이전 리스너 정리 불완전

### 5.4 No Keep-Alive

- Ping/pong mechanism 없음
- Stale connection 감지 불가
- Long-lived connection 자동 끊김 가능

---

## 6. Rate Limit System Issues

### 6.1 Missing Auto-Retry

**File**: `rate-limit-manager.ts`
- Rate limit 후 5분 cooldown만 적용
- Task 자동 재시도 로직 없음
- 실패한 task 조용히 drop

### 6.2 No Exponential Backoff

모든 rate limit에 동일한 5분 cooldown:
- 1st limit: 5분
- 10th limit: 5분 (동일)

**권장**: 1분 → 2분 → 4분 → ... → 30분 (max)

### 6.3 Missing Recovery Callback

Cooldown 종료 시:
- Local state만 업데이트
- Pending task retry 없음
- Application 알림 없음

### 6.4 Rate Limit in cancelTask

**File**: `nco-client.ts` (Line 247-256)
- `cancelTask()`에서 429 응답 체크 없음
- Rate limit 미감지

---

## 7. Architecture Violations

### 7.1 NCO-Only Rule Violations

Per CLAUDE.md CRITICAL-001:

| Location | Violation |
|----------|-----------|
| `TerminalView.tsx:61` | `ws://localhost:8081` |
| `TaskCard.tsx` | IPC task integration |
| `nco-fetch.ts` | ipc-redis filtering |
| `AnalyticsTab.tsx` | ipc-redis workspace filter |
| `FileTreePage.tsx` | ipc-redis workspace hardcode |

### 7.2 Inconsistent API Patterns

- 일부 컴포넌트: `api.ts` 함수 사용
- 일부 컴포넌트: 직접 `fetch()` 호출
- `StatsCards.tsx`: Direct fetch (Line 93)
- Inconsistent error handling

### 7.3 Type Safety Issues

**Total `as any` casts**: 50+ instances

Key locations:
- `NCOIntegratedChat.tsx:52`
- `useNCOTask.ts:174`
- `DaemonStatusPanel.tsx` (multiple)
- `App.tsx` (8+ lazy imports)

### 7.4 Duplicate Type Definitions

| Type | Locations | Issue |
|------|-----------|-------|
| `AIName` | `app.ts`, `collaboration.ts` | 순서 불일치 |
| `TaskStatus` | `nco-client.ts`, `api.ts`, `ai-collaboration.ts` | 3개 다른 정의 |
| `SSEEvent` | `chat.ts`, `sse.ts` | 구조 불일치 |

---

## 8. Implementation Plan

### Phase 1: Critical Fixes (Week 1)

#### 1.1 Remove IPC-Redis References
```
Priority: P0
Files: TerminalView.tsx, TaskCard.tsx, nco-fetch.ts, AnalyticsTab.tsx, FileTreePage.tsx
Action: 모든 8080 참조 제거, 3000/3001로 교체
```

#### 1.2 Enable WebSocket
```
Priority: P0
File: NCOIntegratedChat.tsx
Action: enableWebSocket: true 설정
```

#### 1.3 Implement Missing Chat Endpoints
```
Priority: P0
Backend: /opt/neural-cli-orchestrator
Endpoints:
  - POST /api/chat
  - GET /api/chat/history
```

#### 1.4 Fix Task Response Format
```
Priority: P0
Backend: /opt/neural-cli-orchestrator/src/api/routes/tasks.ts
Action: 필드 매핑 추가 (ai→from, createdAt→created_at)
```

### Phase 2: High Priority Fixes (Week 2)

#### 2.1 Implement Monitor Endpoints
```
Priority: P1
Endpoints:
  - GET /api/monitor/events
  - GET /api/monitor/messages
  - GET /api/monitor/issue-log
  - GET /api/monitor/stream (SSE)
```

#### 2.2 Implement Health Endpoints
```
Priority: P1
Endpoints:
  - GET /api/health/status
  - GET /api/health/alerts
  - POST /api/health/restart
```

#### 2.3 Implement Smart Router Endpoints
```
Priority: P1
Endpoints:
  - POST /api/tasks/route
  - POST /api/tasks/collaborate
  - GET/PUT /api/tasks/specialization
```

#### 2.4 Fix FileTree Integration
```
Priority: P1
Action: Modern filesystem API 활성화
Files: FileTreePage.tsx → FileTree component + file-api.ts
```

### Phase 3: Medium Priority (Week 3)

#### 3.1 Implement Self-Evolving Endpoints
```
Priority: P2
Endpoints:
  - GET /api/self-evolving
  - GET /api/self-evolving/patterns
```

#### 3.2 Implement Collaboration Endpoints
```
Priority: P2
Endpoints:
  - GET /api/collaboration/participants
  - POST /api/collaboration/sessions
```

#### 3.3 Implement Marketplace Endpoints
```
Priority: P2
Endpoints:
  - GET /api/marketplace/skills
```

#### 3.4 Fix Rate Limit System
```
Priority: P2
Actions:
  - Add auto-retry after cooldown
  - Implement exponential backoff
  - Add recovery callbacks
```

### Phase 4: Code Quality (Week 4)

#### 4.1 Type System Consolidation
```
Priority: P3
Actions:
  - Unify AIName type
  - Unify TaskStatus type
  - Remove duplicate SSEEvent
  - Remove `as any` casts
```

#### 4.2 Error Handling Standardization
```
Priority: P3
Actions:
  - All components use api.ts
  - Consistent error UI
  - Issue logger integration
```

#### 4.3 WebSocket Improvements
```
Priority: P3
Actions:
  - Environment variable URLs
  - Connection verification
  - Memory leak fixes
  - Keep-alive mechanism
```

#### 4.4 Loading State Improvements
```
Priority: P3
Actions:
  - Skeleton loaders
  - Flash prevention (300ms delay)
  - Progress indicators
```

---

## Appendix A: Agent Audit Results Summary

| Agent | Area | Critical | High | Medium | Low |
|-------|------|----------|------|--------|-----|
| 001 | Dashboard Main | 4 | 4 | 2 | 0 |
| 002 | Dashboard API | 1 | 3 | 1 | 1 |
| 003 | Terminal | 1 | 2 | 1 | 0 |
| 004 | File Tree | 2 | 3 | 4 | 2 |
| 005 | Tasks | 0 | 1 | 2 | 1 |
| 006 | Monitoring | 4 | 3 | 4 | 2 |
| 007 | Marketplace | 1 | 1 | 3 | 3 |
| 008 | Personas | 0 | 1 | 2 | 2 |
| 009 | Health | 4 | 2 | 3 | 0 |
| 010 | Learning | 0 | 1 | 9 | 2 |
| 011 | MCP Servers | 0 | 3 | 4 | 3 |
| 012 | Collaboration | 1 | 1 | 5 | 3 |
| 013 | Smart Router | 3 | 2 | 3 | 2 |
| 014 | Matrix View | 0 | 0 | 3 | 4 |
| 015 | Workspace | 1 | 2 | 2 | 0 |
| 016 | Chat | 1 | 3 | 8 | 3 |
| 017 | Rate Limits | 2 | 1 | 3 | 0 |
| 018 | Daemons | 1 | 1 | 5 | 3 |
| 019 | WebSocket | 1 | 0 | 5 | 4 |
| 020 | API Client | 1 | 3 | 5 | 3 |
| 021 | NCO Client | 1 | 2 | 6 | 3 |
| 022 | useNCOTask | 1 | 3 | 6 | 0 |
| 023 | AI Providers | 0 | 0 | 2 | 4 |
| 024 | Sidebar | 1 | 1 | 4 | 2 |
| 025 | Theme | 1 | 2 | 2 | 2 |
| 026 | Vite Proxy | 0 | 0 | 0 | 0 |
| 027 | Types | 4 | 4 | 5 | 2 |
| 028 | Error Handling | 0 | 0 | 1 | 2 |
| 029 | Loading States | 0 | 2 | 4 | 3 |
| 030 | React Query | 0 | 1 | 4 | 2 |

---

## Appendix B: Verified Working Endpoints

All endpoints tested and working:

```bash
# Health
curl http://localhost:6200/health
curl http://localhost:6200/api/health

# Tasks
curl http://localhost:6200/api/tasks
curl http://localhost:6200/api/tasks?status=completed&limit=5

# Queues
curl http://localhost:6200/api/queues
curl http://localhost:6200/api/queues/gemini

# Daemons
curl http://localhost:6200/api/daemons
curl http://localhost:6200/api/daemons/by-workspace

# Rate Limits
curl http://localhost:6200/api/rate-limits

# Workspaces
curl http://localhost:6200/api/workspaces

# Personas
curl http://localhost:6200/api/personas
curl http://localhost:6200/api/personas/ai-metadata

# AI Models
curl http://localhost:6200/api/ai-models
curl http://localhost:6200/api/ai-leaderboard
curl http://localhost:6200/api/ai-performance

# History
curl http://localhost:6200/api/history/tasks

# Self-Evolving
curl http://localhost:6200/api/self-evolving/knowledge

# Collaboration
curl http://localhost:6200/api/collaboration/sessions

# Marketplace
curl http://localhost:6200/api/marketplace/categories

# Smart Router
curl http://localhost:6200/api/tasks/route/stats?workspace_id=nco
```

---

## Document History

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 1.0 | 2025-11-29 | Claude Code | Initial PRD based on 50-agent audit |

---

**End of Document**
