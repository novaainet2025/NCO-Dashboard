# Kanban Error Prevention Guide

**Version:** 1.0.0
**Updated:** 2026-01-17
**Status:** ENFORCED

---

## Known Issues and Fixes

### 1. 429 Too Many Requests (Skills Marketplace)

**Symptoms:**
```
GET /api/skills/marketplace/search?q=React 429 (Too Many Requests)
[Repeated for multiple skills: NextJS, Docker, Kubernetes, etc.]
```

**Root Cause:**
- `tool-auto-trigger.ts` calls `/api/skills/marketplace/search` for every detected tool
- No caching or deduplication of requests
- Default rate limit (100/min) exceeded when multiple tasks run concurrently

**Fix Applied:**
1. Added `/api/skills/marketplace/search` endpoint to `vite-skills-plugin.ts`
2. Increased rate limit for skills APIs to 200/min
3. Added caching (5-minute TTL) to `tool-auto-trigger.ts`
4. Added in-flight request deduplication
5. Added failed search cooldown (1-minute) to prevent retry flooding

**Prevention:**
- Always cache API responses for frequently accessed endpoints
- Implement request deduplication for concurrent requests
- Use reasonable rate limits based on expected usage patterns

---

### 2. 409 Conflict (Task Creation)

**Symptoms:**
```
POST http://localhost:6200/api/tasks 409 (Conflict)
```

**Root Cause:**
- Same task submitted multiple times due to React component re-renders
- Race condition when multiple components try to execute the same task

**Fix Applied:**
- Handle 409 Conflict gracefully in `nco-client.ts`
- Return existing task ID instead of throwing an error
- Existing guard in `useKanbanTaskRunner.tsx` prevents most duplicates

**Prevention:**
- Use global task tracking sets to prevent duplicate submissions
- Handle 409 responses as "task already exists" rather than errors
- Implement idempotent task submission APIs

---

## Rate Limit Configuration

| Endpoint | Rate Limit | Window |
|----------|------------|--------|
| `/api/skills/marketplace` | 200 req | 1 min |
| `/api/skills` | 200 req | 1 min |
| `/api/tasks` | 100 req | 1 min |
| `/api/tasks/create` | 20 req | 1 min |
| `/api/chat` | 30 req | 1 min |
| `/api` (default) | 100 req | 1 min |

---

## Caching Strategy

### Skill Search Cache
- **TTL:** 5 minutes
- **Key:** Lowercase skill name
- **Storage:** In-memory Map in `tool-auto-trigger.ts`

### Failed Search Cooldown
- **Duration:** 1 minute
- **Purpose:** Prevent repeated searches for non-existent skills
- **Storage:** In-memory Set in `tool-auto-trigger.ts`

---

## Best Practices for AI Tool Development

1. **Always implement caching** for API calls that may be repeated
2. **Use request deduplication** for concurrent operations
3. **Handle error responses gracefully** (429, 409, etc.)
4. **Set appropriate rate limits** based on expected usage
5. **Add cooldown periods** for failed operations
6. **Use WebSocket** for real-time updates instead of polling

---

## Files Modified

| File | Changes |
|------|---------|
| `plugins/vite-skills-plugin.ts` | Added `/api/skills/marketplace/search` endpoint |
| `plugins/vite-security-middleware-plugin.ts` | Increased skills rate limits |
| `src/lib/tool-auto-trigger.ts` | Added caching, deduplication, cooldown |
| `src/lib/nco-client.ts` | Handle 409 Conflict gracefully |

---

## Monitoring

Watch for these log patterns that indicate issues:

```bash
# Rate limit exceeded
429 (Too Many Requests)

# Task conflict (should be rare now)
409 (Conflict)

# Excessive skill searches
/api/skills/marketplace/search (multiple times per second)
```

---

## Related Rules

- `.nco-rules/KANBAN-BOARD-RULES.md` - Kanban usage rules
- `.nco-rules/MANDATORY-NCO-MASTER-RULES.md` - Master rules
