# Phase 1.3 Analysis Index
**Redis Key Mapping & Migration Analysis**

**Date**: 2025-11-27
**Status**: ✅ COMPLETE

---

## Quick Access

### Primary Documents

1. **[REDIS-KEY-MAPPING.md](./REDIS-KEY-MAPPING.md)** (22 KB, 695 lines)
   - Complete Redis key inventory (31 patterns)
   - Migration mapping table (78 rows)
   - Transformation logic (TypeScript)
   - Rollback procedure
   - Testing strategy
   - **USE THIS FOR**: Implementation reference

2. **[KEY-PATTERN-SUMMARY.md](./KEY-PATTERN-SUMMARY.md)** (9.9 KB, 290 lines)
   - Visual key mapping diagrams
   - Quick reference tables
   - Feature flag schedule
   - Rollback commands
   - **USE THIS FOR**: Quick lookups

3. **[PHASE-1-3-COMPLETION-REPORT.md](./PHASE-1-3-COMPLETION-REPORT.md)** (15 KB)
   - Executive summary
   - Analysis results
   - Migration strategy
   - Risk assessment
   - Next steps
   - **USE THIS FOR**: Management overview

4. **[PHASE-1-3-SUMMARY.txt](./PHASE-1-3-SUMMARY.txt)** (ASCII Art)
   - Plain text summary
   - Terminal-friendly format
   - **USE THIS FOR**: Command-line reference

---

## Document Map

```
.nco-workspace/migration/analysis/
├── REDIS-KEY-MAPPING.md           ← Main technical reference
├── KEY-PATTERN-SUMMARY.md         ← Quick reference
├── PHASE-1-3-COMPLETION-REPORT.md ← Executive summary
├── PHASE-1-3-SUMMARY.txt          ← ASCII summary
└── PHASE-1-3-INDEX.md             ← This file
```

---

## Key Findings Summary

### Redis Patterns Analyzed

| System | Patterns | Categories |
|--------|----------|------------|
| ipc-redis | 23 | Queues (7), Status (3), Tasks (3), Events (5), Rate Limits (1), Specialization (1), Collaboration (3) |
| NCO | 8 | BullMQ (7), Rate Limits (1) |
| **Total** | **31** | **8 categories** |

### Migration Strategies

| Strategy | Patterns | Description |
|----------|----------|-------------|
| DUAL-WRITE | 7 | Write to both systems during transition |
| TRANSFORM | 3 | Convert data format (base64 decode, restructure) |
| READ-ONLY | 3 | NCO reads legacy keys (no migration) |
| DEPRECATE | 5 | Replace with WebSocket |
| ✅ DONE | 2 | Already migrated (rate limits) |
| FUTURE | 3 | Deferred to later phase |

---

## Migration Timeline

| Week | Phase | Activity |
|------|-------|----------|
| 1 | Implementation | Implement DualQueuePoller + DualTaskSubmitter |
| 2 | Dual-Write | Deploy with both queues active |
| 3 | NCO Primary | Switch to NCO, drain legacy queues |
| 4 | NCO Only | Deprecate legacy, full NCO mode |

**Total Duration**: 4 weeks
**Estimated Effort**: 7.5 developer days

---

## Quick Commands

### Check Queue Depths

```bash
# Legacy queues
for ai in gemini codex ollama claude-code copilot cursor-agent; do
  echo -n "$ai: "
  redis-cli LLEN "ai:queue:to:$ai"
done

# NCO queues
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
# Legacy status
redis-cli HGETALL "ipc-redis:ai:status:gemini"

# Active daemons
redis-cli SMEMBERS "ipc-redis:ai:active"
```

---

## Rollback Procedure

**Time**: < 5 minutes
**Data Loss**: ZERO

```bash
# 1. Stop NCO workers
pm2 stop nco-worker-*

# 2. Enable legacy queues
sed -i 's/NCO_ENABLE_LEGACY_QUEUES=false/NCO_ENABLE_LEGACY_QUEUES=true/' \
  /opt/neural-cli-orchestrator/.env

sed -i 's/VITE_DUAL_WRITE_QUEUES=false/VITE_DUAL_WRITE_QUEUES=true/' \
  /mnt/d/NCO-Dashboard/.env

# 3. Restart services
pm2 restart nco-worker-*
npm run dev

# 4. Verify
redis-cli MONITOR | grep "ai:queue:to"
```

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

## Risk Assessment

**Overall Risk**: LOW

| Risk Factor | Severity | Probability | Mitigation |
|-------------|----------|-------------|------------|
| Queue Divergence | HIGH | LOW | Monitor every 10s |
| Task Data Loss | HIGH | VERY LOW | Dual-write redundancy |
| Performance Degradation | MEDIUM | LOW | < 10ms overhead |
| Rollback Failure | MEDIUM | VERY LOW | Weekly drills |

---

## Next Steps

### Phase 1.4: Implementation (3 days)
- [ ] Implement `DualQueuePoller` in NCO
- [ ] Implement `DualTaskSubmitter` in Dashboard
- [ ] Add feature flag support
- [ ] Write unit tests (80% coverage)
- [ ] Write integration tests (6 scenarios)

### Phase 1.5: Staging (2 days)
- [ ] Deploy to staging
- [ ] Run load tests (100 tasks/sec)
- [ ] Verify queue depths
- [ ] Test rollback

### Phase 1.6: Production (2 weeks)
- [ ] Deploy to production
- [ ] Gradual rollout (10% → 50% → 100%)
- [ ] Monitor continuously
- [ ] Migrate to NCO-only

---

## Related Documents

### Phase 1 (Frontend Analysis)
- `FRONTEND-PAGES-ANALYSIS.md` - React component inventory
- `BACKEND-API-INVENTORY.md` - API endpoint mapping
- `BACKEND-API-GAP.md` - Missing API implementations

### Migration Planning
- `INDEX.md` - Overall migration index
- `SUMMARY.md` - High-level migration summary
- `README.md` - Migration workspace overview

---

**Document Version**: 1.0
**Last Updated**: 2025-11-27
**Author**: Claude Code (NCO Migration Team)
**Status**: Ready for Phase 1.4
