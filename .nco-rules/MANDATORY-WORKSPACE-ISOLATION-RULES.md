# Mandatory Workspace Isolation Rules (P0 - ABSOLUTE)

**Version:** 1.0.0
**Updated:** 2026-01-17
**Status:** ENFORCED

---

## Core Principle

> **모든 데이터는 워크스페이스별로 철저하게 격리됩니다.**
>
> Discussion, Plan, Kanban 페이지는 현재 워크스페이스의 데이터만 표시합니다.
> 다른 워크스페이스의 데이터는 명시적으로 요청하지 않는 한 표시되지 않습니다.

---

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│  WorkspaceContext (중앙화된 워크스페이스 관리)              │
│  ─────────────────────────────────────────                  │
│  - currentWorkspace: 현재 선택된 워크스페이스               │
│  - workspaces: 등록된 모든 워크스페이스 목록                │
│  - localStorage: 'nco-current-workspace' 키로 지속성        │
└─────────────────────────────────────────────────────────────┘
                           │
                           ▼
    ┌──────────────────────┼──────────────────────┐
    │                      │                      │
    ▼                      ▼                      ▼
┌─────────┐         ┌─────────┐         ┌─────────┐
│Discussion│         │  Plan   │         │ Kanban  │
│  Page   │         │  Page   │         │  Page   │
└────┬────┘         └────┬────┘         └────┬────┘
     │                   │                   │
     ▼                   ▼                   ▼
┌─────────┐         ┌─────────┐         ┌─────────┐
│Sessions │         │  Plans  │         │  Tasks  │
│ filtered│         │ filtered│         │ filtered│
│by ws    │         │by ws    │         │by ws    │
└─────────┘         └─────────┘         └─────────┘
```

---

## Page-Level Implementation

### 1. Discussion Page (토론)

| Component | Implementation |
|-----------|----------------|
| **Session Creation** | `workspaceId`, `workspaceName` 필수 포함 |
| **Session List** | API query: `?workspace={currentWorkspace}` |
| **Recent Discussions** | localStorage에 workspace 저장, 필터링 적용 |
| **UI Indicator** | 헤더에 워크스페이스 배지 표시 |

```typescript
// Session creation
const response = await fetch('/api/realtime/discussion', {
  body: JSON.stringify({
    topic,
    participants,
    workspaceId,      // REQUIRED
    workspaceName,    // REQUIRED
  }),
});

// Session list with workspace filter
const sessionsRes = await fetch(`/api/realtime/sessions?workspace=${currentWorkspace}`);
```

### 2. Plan Page (플랜)

| Component | Implementation |
|-----------|----------------|
| **usePlanFilters** | `initialWorkspace` prop으로 현재 워크스페이스 기본값 |
| **Plan Creation** | `workspace` 필드 필수 ('default' 금지) |
| **Filter Sync** | `currentWorkspace` 변경 시 자동 필터 동기화 |
| **UI Indicator** | 헤더에 워크스페이스 배지 표시 |

```typescript
// Filter hook with workspace isolation
const { workspaceFilter, setWorkspaceFilter, filteredPlans } = usePlanFilters({
  plans,
  initialWorkspace: currentWorkspace?.name,  // Strict isolation
});

// Sync on workspace change
useEffect(() => {
  if (currentWorkspace?.name) {
    setWorkspaceFilter(currentWorkspace.name);
  }
}, [currentWorkspace]);
```

### 3. Kanban Page (칸반)

| Component | Implementation |
|-----------|----------------|
| **Sidebar Tree** | 현재 워크스페이스 자동 확장 |
| **Group Selection** | 현재 워크스페이스의 첫 번째 그룹 자동 선택 |
| **Task Filter** | 선택된 워크스페이스+그룹의 태스크만 표시 |
| **UI Indicator** | 헤더에 워크스페이스 배지 표시 |

```typescript
// Auto-expand current workspace
useEffect(() => {
  if (currentWorkspace?.name) {
    setExpandedWorkspaces(prev => ({ ...prev, [currentWorkspace.name]: true }));
  }
}, [currentWorkspace]);

// Auto-select current workspace's first group
useEffect(() => {
  const currentWsTree = sidebarTree.find(ws => ws.workspace === currentWorkspace?.name);
  if (currentWsTree?.groups.length > 0) {
    setSelectedGroup({
      workspace: currentWsTree.workspace,
      group: currentWsTree.groups[0].group,
    });
  }
}, [sidebarTree, currentWorkspace]);
```

---

## API-Level Implementation

### Sessions API (`/api/realtime/sessions`)

```typescript
// GET /api/realtime/sessions?workspace=NCO-Dashboard
if (workspaceFilter && workspaceFilter !== 'all') {
  sessions = sessions.filter(session =>
    session.workspaceName?.toLowerCase() === workspaceFilter.toLowerCase() ||
    session.workspaceId?.toLowerCase() === workspaceFilter.toLowerCase()
  );
}
```

### Tasks API (`/api/tasks`)

```typescript
// GET /api/tasks?workspace=NCO-Dashboard
if (filters.workspace) {
  conditions.push('workspace = ?');
  params.push(filters.workspace);
}
```

### Plans API (`/api/plans`)

```typescript
// POST /api/plans - workspace validation
if (!workspace || workspace === 'default') {
  return res.status(400).json({
    error: 'Workspace is required. "default" workspace is forbidden.'
  });
}
```

---

## UI Components

### Workspace Badge (필수)

모든 페이지 헤더에 현재 워크스페이스를 표시하는 배지가 필요합니다:

```tsx
{/* Workspace Badge for strict isolation indicator */}
<span className="px-2 py-0.5 text-xs bg-primary/10 text-primary rounded-full flex items-center gap-1">
  <span className="w-2 h-2 bg-primary rounded-full animate-pulse" />
  {currentWorkspace?.name || 'NCO-Dashboard'}
</span>
```

---

## Data Flow Rules

### Required Fields

| Entity | Required Workspace Fields |
|--------|---------------------------|
| **Discussion Session** | `workspaceId`, `workspaceName` |
| **Plan** | `workspace` (NOT 'default') |
| **Task** | `workspace` (NOT 'default') |
| **Collaboration Session** | `workspace_id` |

### Forbidden Values

| Field | Forbidden Values |
|-------|------------------|
| `workspace` | `'default'`, `''`, `null`, `undefined` |
| `workspaceId` | `''`, `null`, `undefined` |

---

## Validation Rules

### Plan Creation Validation

```typescript
// vite-plan-plugin.ts
if (!workspace || workspace === 'default') {
  return sendError(res, 400, 'Workspace is required. "default" is forbidden.');
}
```

### Task Creation Validation

```typescript
// vite-tasks-plugin.ts
if (workspace === 'default') {
  return sendError(res, 400, 'Default workspace is forbidden.');
}
```

---

## Migration Guide

기존 데이터가 워크스페이스 정보 없이 생성된 경우:

1. **Sessions**: `workspaceName` 없는 세션은 'all' 필터에서만 표시
2. **Plans**: `workspace` 없는 플랜은 'NCO-Dashboard'로 기본 설정
3. **Tasks**: `workspace` 없는 태스크는 'NCO-Dashboard'로 기본 설정

---

## Files Modified

| File | Changes |
|------|---------|
| `src/pages/DiscussionLobby.tsx` | Workspace badge, filtered recent discussions |
| `src/pages/RealtimeDashboard.tsx` | Default workspace filter, API query param |
| `src/pages/PlanPage.tsx` | Workspace badge, sync with context |
| `src/pages/KanbanPage.tsx` | Workspace badge, auto-expand, auto-select |
| `src/hooks/usePlanFilters.ts` | `initialWorkspace` prop support |
| `plugins/vite-realtime-sessions-plugin.ts` | Workspace query parameter support |

---

## Compliance Checklist

- [ ] 새 세션/플랜/태스크 생성 시 워크스페이스 필수 포함
- [ ] API 호출 시 워크스페이스 필터 파라미터 포함
- [ ] 'default' 워크스페이스 사용 금지
- [ ] 페이지 헤더에 워크스페이스 배지 표시
- [ ] 워크스페이스 변경 시 자동 필터 동기화

---

## Related Rules

- `.nco-rules/CLAUDE.md` - Master rules reference
- `.nco-rules/MANDATORY-NCO-MASTER-RULES.md` - NCO master rules
- `.nco-rules/KANBAN-BOARD-RULES.md` - Kanban board rules
- `.nco-rules/PLAN-BOARD-RULES.md` - Plan board rules
