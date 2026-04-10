# NCO Dashboard - Route Consolidation

**Status**: Implemented
**Date**: 2025-11-27
**Version**: 2.0

## Overview

This document describes the route consolidation implemented to streamline the NCO Dashboard navigation by consolidating 14 legacy routes into 6 unified pages.

## Architecture Changes

### 1. Route Redirect System

Added automatic redirect handling in `App.tsx`:
- Legacy routes automatically redirect to unified pages with appropriate tab parameters
- URL is updated using `window.history.replaceState()` for clean URLs
- No page reload required - seamless client-side navigation

### 2. Simplified Page Types

Updated `src/types/app.ts`:
```typescript
// Core pages
export type CorePage = 'dashboard' | 'terminal' | 'file-tree';

// New unified pages
export type UnifiedPage = 'tasks' | 'monitoring' | 'marketplace' | 'personas' | 'health' | 'learning' | 'chat';

// Integration pages
export type IntegrationPage = 'mcp' | 'collaboration' | 'smart-router';

// Advanced pages
export type AdvancedPage = 'matrix-view' | 'workspace-test';
```

### 3. Organized Sidebar Navigation

Updated `src/components/layout/Sidebar.tsx`:
- Grouped navigation into 4 sections: Core, Unified Pages, Integration, Advanced
- Added "New" badges to unified pages
- Removed 14 legacy menu items
- Cleaner, more intuitive navigation structure

## New Unified Routes

### 1. `/monitoring` - Unified Monitoring Dashboard
**Replaces**: 4 legacy routes
- `/event-monitoring` → `/monitoring?tab=events`
- `/monitor` → `/monitoring?tab=messages`
- `/healthMonitoring` → `/monitoring?tab=health`
- `/issue-log` → `/monitoring?tab=issues`

**Features**:
- Event monitoring with auto-recovery
- AI message delivery tracking
- Real-time health monitoring
- Issue log with resolution tracking

### 2. `/tasks` - Unified Task Manager
**Replaces**: 3 legacy routes
- `/task-master` → `/tasks?tab=active`
- `/daemon-tasks` → `/tasks?tab=daemon`
- `/tool-usage` → `/tasks?tab=analytics`

**Features**:
- Active task management
- Daemon queue monitoring
- Tool usage analytics
- Task hierarchy and delegation

### 3. `/marketplace` - Unified Marketplace
**Replaces**: 2 legacy routes
- `/skills` → `/marketplace?tab=installed`
- `/streaming-marketplace` → `/marketplace?tab=streaming`

**Features**:
- Browse and install skills
- Real-time streaming search
- Skill management
- MCP server integration

### 4. `/personas` - Unified Persona Manager
**Replaces**: 2 legacy routes
- `/ai-personas` → `/personas?tab=gallery`
- `/persona-management` → `/personas?tab=editor`

**Features**:
- AI team gallery
- Persona configuration editor
- Role management
- Capability assignment

### 5. `/health` - Health & Recovery Dashboard
**Replaces**: 1 legacy route
- `/recovery` → `/health?tab=recovery`

**Features**:
- Auto-recovery analytics
- Health diagnostics
- Predictive alerts
- System performance monitoring

### 6. `/learning` - Learning & Evolution Dashboard
**Replaces**: 2 legacy routes
- `/history` → `/learning?tab=history`
- `/self-evolving` → `/learning?tab=evolution`

**Features**:
- Task history analysis
- Pattern learning from ML
- Self-evolution tracking
- Knowledge permanence

## Core Routes (Unchanged)

| Route | Description |
|-------|-------------|
| `/dashboard` | Main dashboard with task monitoring |
| `/terminal` | Terminal for running workspace commands |
| `/file-tree` | File management and editor |

## Integration Routes (Unchanged)

| Route | Description |
|-------|-------------|
| `/mcp` | MCP Server management |
| `/collaboration` | AI collaboration sessions |
| `/smart-router` | Task routing and API configuration |

## Advanced Routes (Unchanged)

| Route | Description |
|-------|-------------|
| `/matrix-view` | Multi-dimensional task view |
| `/workspace-test` | Task planning and testing |

## Implementation Details

### Redirect Logic (`App.tsx`)

```typescript
const redirectMap: Record<string, { page: PageType; tab?: string }> = {
  'event-monitoring': { page: 'monitoring', tab: 'events' },
  'monitor': { page: 'monitoring', tab: 'messages' },
  'healthMonitoring': { page: 'monitoring', tab: 'health' },
  'issue-log': { page: 'monitoring', tab: 'issues' },
  'task-master': { page: 'tasks', tab: 'active' },
  'daemon-tasks': { page: 'tasks', tab: 'daemon' },
  'tool-usage': { page: 'tasks', tab: 'analytics' },
  'skills': { page: 'marketplace', tab: 'installed' },
  'streaming-marketplace': { page: 'marketplace', tab: 'streaming' },
  'ai-personas': { page: 'personas', tab: 'gallery' },
  'persona-management': { page: 'personas', tab: 'editor' },
  'recovery': { page: 'health', tab: 'recovery' },
  'history': { page: 'learning', tab: 'history' },
  'self-evolving': { page: 'learning', tab: 'evolution' },
};
```

### Simplified Render Logic

Removed legacy route cases from `renderPage()`:
- Before: 28 switch cases
- After: 12 switch cases
- Improvement: 57% reduction in route complexity

### Lazy Loading Optimization

Removed unused legacy component imports:
- Before: 26 lazy imports
- After: 12 lazy imports
- Improvement: 54% reduction in bundle size impact

## Benefits

1. **Reduced Complexity**: 14 routes consolidated into 6 unified pages
2. **Better Organization**: Related features grouped together with tabs
3. **Cleaner Navigation**: Sidebar reduced from 24 items to 13 items
4. **Performance**: Fewer lazy-loaded components
5. **Maintainability**: Single unified component per feature area
6. **User Experience**: More intuitive navigation with logical grouping

## Testing

To test the route redirects:

1. Open `test-routes.html` in a browser
2. Click on legacy routes to verify redirects work
3. Check that URLs are updated correctly
4. Verify tab parameters are preserved

Or test programmatically:
```bash
# Start dev server
npm run dev

# Visit legacy routes and verify redirects
# e.g., http://localhost:6260/task-master → http://localhost:6260/tasks?tab=active
```

## Migration Guide

For users with bookmarks to legacy routes:

- All legacy routes automatically redirect to new unified pages
- Bookmarks will continue to work but show the new URL
- No action required from users
- Update documentation to reference new routes

## Future Considerations

1. Add `/chat` route for unified chat interface (when component is ready)
2. Consider adding breadcrumb navigation for complex tab structures
3. Add keyboard shortcuts for quick navigation between tabs
4. Implement route-based analytics to track page usage

## Files Modified

1. `/mnt/d/NCO-Dashboard/src/App.tsx`
   - Added redirect logic in `getInitialPage()`
   - Simplified `renderPage()` switch statement
   - Cleaned up lazy imports

2. `/mnt/d/NCO-Dashboard/src/types/app.ts`
   - Reorganized `PageType` into semantic categories
   - Added type safety for route categories

3. `/mnt/d/NCO-Dashboard/src/components/layout/Sidebar.tsx`
   - Restructured navigation into sections
   - Added badge support for "New" indicators
   - Removed 14 legacy menu items

## Rollback Plan

If issues arise, revert by:

1. Restore previous versions of modified files from git
2. Run `git checkout HEAD~1 -- src/App.tsx src/types/app.ts src/components/layout/Sidebar.tsx`
3. Rebuild: `npm run build`

## Notes

- Legacy component files are still present in `/src/pages/` but no longer imported in `App.tsx`
- Can safely delete legacy components after confirming unified pages work correctly
- Consider archiving legacy components to `.nco-workspace/archive/` before deletion
