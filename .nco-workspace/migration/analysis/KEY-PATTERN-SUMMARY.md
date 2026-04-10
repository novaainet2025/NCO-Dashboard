# Redis Key Pattern Summary
**Quick Reference for Phase 1.3 Migration**

---

## Visual Key Mapping

```
┌─────────────────────────────────────────────────────────────────────┐
│                    ipc-redis → NCO Key Migration                    │
└─────────────────────────────────────────────────────────────────────┘

┌──────────────────────────────┐       ┌──────────────────────────────┐
│     ipc-redis (Legacy)       │       │       NCO (Target)           │
└──────────────────────────────┘       └──────────────────────────────┘

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
 QUEUES (Message Passing)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

 ai:queue:to:gemini              →    nco-gemini:wait
 ai:queue:to:codex               →    nco-codex:wait
 ai:queue:to:ollama              →    nco-ollama:wait
 ai:queue:to:claude-code         →    nco-claude-code:wait
 ai:queue:to:copilot             →    nco-copilot:wait
 ai:queue:to:cursor-agent        →    nco-cursor-agent:wait

 Migration: DUAL-WRITE (Phase 2-3) → NCO-ONLY (Phase 4)

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
 TASKS (Job Metadata)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

 task_1732694400_123 (HASH)     →    nco-gemini:123 (HASH)
 orchestrator_* (HASH)           →    nco-{ai}:{job_id} (HASH)

 Fields:
   content (base64)              →    data.prompt (decoded)
   from                          →    data.context.from
   status                        →    [BullMQ managed]
   progress                      →    progress
   result                        →    returnvalue

 Migration: TRANSFORM (decode base64, restructure)

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
 RATE LIMITING
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

 ai:rate_limit:gemini            ⇄    nco:rate-limit:gemini
                                 ↑
                          ✅ DUAL-READ ALREADY IMPLEMENTED
                             (rate-limit-store.ts:137-201)

 NCO reads BOTH keys for backward compatibility

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
 STATUS (Daemon Health)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

 ipc-redis:ai:status:gemini      →    [In-Memory Workers]
 ipc-redis:ai:status:codex       →    [In-Memory Workers]
 ipc-redis:ai:active (SET)       →    [In-Memory Set]

 Migration: READ-ONLY (NCO reads legacy keys for daemon detection)

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
 EVENTS (Notifications)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

 ai:events:to:claude             →    [WebSocket /nco-ws]
 ai:events:global                →    [WebSocket /nco-ws]
 ai:events:task-completed        →    BullMQ QueueEvents

 Migration: DEPRECATE (NCO uses WebSocket for real-time streaming)

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
 RESPONSES (AI Output)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

 ai:queue:from:gemini            →    [WebSocket Stream]
 ai:results:to:claude            →    [WebSocket Stream]

 Migration: DEPRECATE (NCO streams results via WebSocket)
```

---

## Key Pattern Statistics

### ipc-redis Patterns (23 total)

| Category | Count | Type | TTL | Migration |
|----------|-------|------|-----|-----------|
| Queues | 7 | LIST | None | DUAL-WRITE |
| Status | 3 | HASH/SET | None | READ-ONLY |
| Tasks | 3 | HASH | 3600s | TRANSFORM |
| Events | 5 | LIST/PUBSUB | 1000 items | DEPRECATE |
| Rate Limits | 1 | STRING | Variable | ✅ DONE |
| Specialization | 1 | STRING | 30 days | COPY-ONCE |
| Collaboration | 3 | SET/LIST | None | FUTURE |

### NCO Patterns (8 total)

| Category | Count | Type | TTL | Source |
|----------|-------|------|-----|--------|
| BullMQ Queues | 6 | ZSET/LIST | Variable | queue-factory.ts |
| BullMQ Jobs | 1 | HASH | Variable | BullMQ managed |
| Rate Limits | 1 | STRING | Variable | rate-limit-store.ts |

---

## Migration Timeline

```
Week 1: Preparation
├─ Implement DualQueuePoller (NCO)
├─ Implement DualTaskSubmitter (Dashboard)
├─ Add feature flags
└─ Unit tests

Week 2: Dual-Write Phase
├─ Deploy NCO (NCO_ENABLE_LEGACY_QUEUES=true)
├─ Deploy Dashboard (VITE_DUAL_WRITE_QUEUES=true)
└─ Monitor queue depths

Week 3: NCO Primary
├─ Disable dual-write (VITE_DUAL_WRITE_QUEUES=false)
├─ Drain legacy queues
└─ Verify zero legacy writes

Week 4: NCO Only
├─ Disable legacy polling (NCO_ENABLE_LEGACY_QUEUES=false)
├─ Archive migration code
└─ Update docs
```

---

## Feature Flags

### Environment Variables

```bash
# NCO Engine (/opt/neural-cli-orchestrator/.env)
NCO_ENABLE_LEGACY_QUEUES=true      # Read from ai:queue:to:{ai}
NCO_ENABLE_LEGACY_STATUS=true      # Read from ipc-redis:ai:status:{ai}

# Dashboard (/mnt/d/NCO-Dashboard/.env)
VITE_DUAL_WRITE_QUEUES=true        # Write to both systems
VITE_NCO_ONLY_MODE=false           # Disable ipc-redis completely
```

### Rollout Schedule

| Week | NCO_ENABLE_LEGACY_QUEUES | VITE_DUAL_WRITE_QUEUES | NCO_ONLY_MODE |
|------|--------------------------|-------------------------|---------------|
| 1 | true | false | false |
| 2 | true | true | false |
| 3 | true | false | false |
| 4 | false | false | true |

---

## Quick Commands

### Check Queue Depths

```bash
# Legacy queues
for ai in gemini codex ollama claude-code copilot cursor-agent; do
  echo -n "$ai: "
  redis-cli LLEN "ai:queue:to:$ai"
done

# NCO queues (BullMQ)
for ai in gemini codex ollama claude-code copilot cursor-agent; do
  echo -n "$ai: "
  redis-cli LLEN "nco-$ai:wait"
done
```

### Check Rate Limits

```bash
# Legacy format
redis-cli GET "ai:rate_limit:gemini"

# NCO format
redis-cli GET "nco:rate-limit:gemini"
```

### Check Daemon Status

```bash
# Legacy status (HASH)
redis-cli HGETALL "ipc-redis:ai:status:gemini"

# Active daemons (SET)
redis-cli SMEMBERS "ipc-redis:ai:active"
```

### Check BullMQ Job

```bash
# Job metadata
redis-cli HGETALL "nco-gemini:123"

# Active jobs
redis-cli ZRANGE "nco-gemini:active" 0 -1 WITHSCORES

# Waiting jobs
redis-cli LRANGE "nco-gemini:wait" 0 -1
```

---

## Rollback Procedure

**Time to Rollback**: < 5 minutes

### Steps

1. **Stop NCO Workers**
   ```bash
   pm2 stop nco-worker-*
   ```

2. **Update Environment**
   ```bash
   # NCO
   echo "NCO_ENABLE_LEGACY_QUEUES=true" >> /opt/neural-cli-orchestrator/.env

   # Dashboard
   echo "VITE_DUAL_WRITE_QUEUES=true" >> /mnt/d/NCO-Dashboard/.env
   ```

3. **Restart Services**
   ```bash
   pm2 restart nco-worker-*
   npm run dev  # Dashboard
   ```

4. **Verify**
   ```bash
   # Check legacy queues are being polled
   redis-cli MONITOR | grep "ai:queue:to"
   ```

**Data Loss**: ZERO (legacy keys never deleted)

---

## Complexity Assessment

| Factor | Score | Notes |
|--------|-------|-------|
| **Code Changes** | 7/10 | New dual-read/write classes |
| **Testing Effort** | 6/10 | Unit + integration tests needed |
| **Deployment Risk** | 3/10 | Feature flags enable safe rollout |
| **Rollback Risk** | 1/10 | Full rollback in < 5 minutes |
| **Data Loss Risk** | 0/10 | No keys deleted, dual-write |
| **Performance Impact** | 2/10 | Minimal (< 10ms overhead) |

**Overall Complexity**: MEDIUM

---

## Success Criteria

### Week 2 (Dual-Write)
- ✅ All tasks written to both queues
- ✅ Queue depths match (±5 tasks)
- ✅ Zero task drops

### Week 3 (NCO Primary)
- ✅ Legacy queue depth → 0
- ✅ All tasks processed by NCO
- ✅ Latency < 200ms (p95)

### Week 4 (NCO Only)
- ✅ Zero legacy queue reads
- ✅ All monitoring shows NCO only
- ✅ Rollback test passes

---

**Document Version**: 1.0
**Last Updated**: 2025-11-27
**Related**: REDIS-KEY-MAPPING.md
