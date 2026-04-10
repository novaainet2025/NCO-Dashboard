# Realtime Discussion-First UX Implementation

**Date:** 2026-01-09
**Status:** Completed

## Overview

Changed NCO Dashboard's default entry point from the landing page to the realtime discussion lobby, prioritizing collaborative AI discussion as the primary use case.

## Changes Made

### 1. App.tsx - Default Route Change

**File:** `/mnt/d/NCO-Dashboard/src/App.tsx`

- Changed default route from `'landing'` to `'discussion-lobby'`
- Updated fallback route to `'discussion-lobby'`
- Added explanatory comments for future maintainers

```typescript
// Root path ('/') shows realtime discussion lobby
if (!path || path === '') {
  return 'discussion-lobby';
}

return validPages.includes(path as PageType) ? (path as PageType) : 'discussion-lobby';
```

### 2. Constants - Realtime Configuration

**File:** `/mnt/d/NCO-Dashboard/src/lib/constants.ts`

Added new constants for realtime discussion configuration:

```typescript
export const DEFAULT_MODE = 'realtime';
export const REALTIME_FIRST = true;
export const DEFAULT_PAGE = 'discussion-lobby';

export const REALTIME_CONFIG = {
  autoConnect: true,
  autoCreateSession: false,
  defaultParticipants: ['gemini', 'claude-code'] as AIProvider[],
  enableAnalysis: true,
  minParticipants: 2,
  maxParticipants: 9,
  defaultRounds: 3,
  defaultTimeLimit: 30, // minutes
  defaultTokenBudget: 10000,
} as const;
```

### 3. Sidebar - Menu Reordering

**File:** `/mnt/d/NCO-Dashboard/src/components/layout/Sidebar.tsx`

- Moved "Realtime Discussion" to top of navigation section
- Added "NEW" badge to highlight the feature
- Updated menu order to prioritize discussion-first workflow

```typescript
{
  title: t('nav.navigation'),
  items: [
    { id: 'discussion-lobby', icon: MessageSquare, label: 'Realtime Discussion', description: 'AI Discussion & Collaboration', badge: 'NEW' },
    { id: 'dashboard', icon: Home, label: t('nav.dashboard'), ... },
    // ... rest of items
  ]
}
```

### 4. RealtimeQuickStart Component (NEW)

**File:** `/mnt/d/NCO-Dashboard/src/components/RealtimeQuickStart.tsx`

Created new component for one-click discussion start with three presets:

1. **Code Review** - Best practices discussion
   - Participants: claude-code, gemini, aider
   - Focus: Code quality and standards

2. **Architecture** - System design discussion
   - Participants: claude-code, gemini, codex
   - Focus: Scalability and design patterns

3. **Debug Session** - Collaborative debugging
   - Participants: gemini, claude-code, cursor-agent
   - Focus: Issue resolution and troubleshooting

**Features:**
- Auto-detects available AI providers
- Filters to running/non-rate-limited AIs
- Shows availability status per preset
- One-click start with sensible defaults
- Fallback to default participants if preset AIs unavailable

### 5. DiscussionLobby Integration

**File:** `/mnt/d/NCO-Dashboard/src/pages/DiscussionLobby.tsx`

- Integrated `RealtimeQuickStart` component at top of lobby
- Maintained existing custom discussion configuration
- Added quick start section above manual configuration

### 6. Landing Page Updates

**File:** `/mnt/d/NCO-Dashboard/src/pages/LandingPage.tsx`

- Changed primary CTA from "Get Started Free" to "Start Discussion"
- Updated icon from `ArrowRight` to `MessageSquare`
- Changed navigation target from `/dashboard` to `/discussion-lobby`
- Maintains consistent realtime-first messaging

## User Flow

### Before (Dashboard-First)
```
/ (root) → Landing Page → Dashboard → ... → Discussion Lobby
```

### After (Discussion-First)
```
/ (root) → Discussion Lobby
           ├─ Quick Start (3 presets)
           └─ Custom Configuration

Landing Page → Start Discussion → Discussion Lobby
```

## Testing

### Type Safety
```bash
npx tsc --noEmit  # ✅ PASSED
```

### Manual Testing Checklist
- [ ] Root path (`/`) redirects to discussion lobby
- [ ] Sidebar shows "Realtime Discussion" at top with NEW badge
- [ ] Quick Start component displays 3 presets
- [ ] Quick Start checks AI availability correctly
- [ ] Landing page CTA navigates to discussion lobby
- [ ] Fallback to discussion lobby on invalid routes
- [ ] All existing routes still functional

## Configuration

### Default Participants
`['gemini', 'claude-code']` - Balanced pair for quality discussions

### Min/Max Participants
- Minimum: 2 AIs (required for discussion)
- Maximum: 9 AIs (all available providers)

### Default Settings
- Rounds: 3
- Time Limit: 30 minutes
- Token Budget: 10,000 per AI

## Benefits

1. **Faster Entry** - Users reach collaboration features immediately
2. **Discovery** - Realtime discussion becomes primary feature
3. **Guided Experience** - Quick Start presets reduce setup friction
4. **Flexibility** - Manual configuration still available for advanced users
5. **Consistent UX** - All paths lead to discussion-first workflow

## Backward Compatibility

- All existing routes remain functional
- Landing page accessible via `/landing`
- Dashboard accessible via `/dashboard`
- No breaking changes to API or data structures

## Future Enhancements

1. **Preset Customization** - Allow users to save custom presets
2. **AI Availability Forecast** - Show predicted availability windows
3. **Session Templates** - Save common discussion configurations
4. **Quick Resume** - One-click resume of recent discussions
5. **Preset Recommendations** - AI-suggested presets based on workspace context

## Related Files

- `/mnt/d/NCO-Dashboard/src/App.tsx`
- `/mnt/d/NCO-Dashboard/src/lib/constants.ts`
- `/mnt/d/NCO-Dashboard/src/components/layout/Sidebar.tsx`
- `/mnt/d/NCO-Dashboard/src/components/RealtimeQuickStart.tsx`
- `/mnt/d/NCO-Dashboard/src/pages/DiscussionLobby.tsx`
- `/mnt/d/NCO-Dashboard/src/pages/LandingPage.tsx`

## References

- [Realtime Discussion Page](/mnt/d/NCO-Dashboard/src/pages/RealtimeDiscussionPage.tsx)
- [AI Provider Types](/mnt/d/NCO-Dashboard/src/types/ai-provider.ts)
- [Chat Types](/mnt/d/NCO-Dashboard/src/types/chat.ts)
