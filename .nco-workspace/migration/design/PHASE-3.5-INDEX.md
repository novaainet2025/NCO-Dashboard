# Phase 3.5: Health & Recovery Consolidation - Document Index

**Phase:** 3.5
**Date:** 2025-11-27
**Status:** Design Complete

---

## Overview

Phase 3.5 consolidates 2 health/recovery monitoring pages into a unified dashboard, reducing code by 36% while preserving all functionality.

---

## Core Documents

### 1. PHASE-3.5-SUMMARY.md
**Purpose:** Executive summary for quick review
**Audience:** Project leads, stakeholders
**Length:** 3 pages
**Key Sections:**
- Quick stats comparison
- Component structure
- Migration timeline
- Success criteria
- Approval checklist

**Start here if:** You need a high-level overview or approval decision.

---

### 2. HEALTH-RECOVERY-DESIGN.md
**Purpose:** Complete technical design specification
**Audience:** Developers, architects
**Length:** 40 pages
**Key Sections:**
1. Current state analysis (RecoveryDashboard + HealthMonitoringPage)
2. Unified architecture design
3. Component specifications (5 components)
4. Data management (2 hooks)
5. API integration (9 endpoints)
6. Shared utilities (3 files)
7. Migration plan (7 phases)
8. Testing strategy (unit, integration, E2E)
9. Performance optimization
10. Code savings analysis
11. Backward compatibility
12. Future enhancements
13. Risk assessment
14. Success metrics
15. Conclusion

**Start here if:** You're implementing the consolidation or need detailed specs.

---

### 3. HEALTH-RECOVERY-COMPARISON.md
**Purpose:** Side-by-side feature comparison and analysis
**Audience:** Developers, QA, designers
**Length:** 15 pages
**Key Sections:**
- Pages overview
- API endpoints comparison
- Data structures comparison
- UI components breakdown
- Feature matrix
- State variables comparison
- Duplicated code analysis (6 patterns)
- Unique features to preserve
- Merge strategy
- Benefits summary

**Start here if:** You need to understand differences between the two pages or validate feature parity.

---

## Supporting Documents

### Migration Directory Structure
```
.nco-workspace/migration/
├── design/
│   ├── PHASE-3.5-INDEX.md          # This file
│   ├── PHASE-3.5-SUMMARY.md        # Executive summary
│   ├── HEALTH-RECOVERY-DESIGN.md   # Full design spec
│   └── MONITORING-PAGES-COMPARISON.md  # 4-page analysis
├── analysis/
│   └── HEALTH-RECOVERY-COMPARISON.md  # 2-page comparison
└── (other phases...)
```

---

## Quick Reference

### Key Metrics

| Metric | Value |
|--------|-------|
| Pages consolidated | 2 → 1 (50% reduction) |
| Lines of code | 964 → 620 (-36%) |
| Duplicated code eliminated | 256 lines (100%) |
| API endpoints | 9 (unchanged) |
| State variables | 14 → 9 (-36%) |
| Bundle size | 53KB → 40KB (-24%) |
| Estimated time | 8.5 hours |

---

### Component Hierarchy

```
HealthAndRecoveryDashboard (120 lines)
├── SystemHealthBanner (80 lines)
│   ├── Circuit breakers (from Recovery)
│   └── Daemon heartbeat (from Health)
├── AIHealthCard (120 lines) × 6
│   ├── Health metrics (from Health)
│   ├── Recovery stats (from Recovery)
│   └── Control buttons (from Health)
├── TimelinePanel (100 lines)
│   ├── Recovery events tab
│   └── Health alerts tab
└── ControlActions (60 lines)
    ├── Restart button
    └── Throttle/Unthrottle button

Total: ~880 lines (including utilities)
```

---

### API Mapping

**Health APIs (5 endpoints):**
```
GET    /api/health/status           # Real-time status
GET    /api/health/alerts?limit=20  # Recent alerts
POST   /api/health/restart          # Restart AI
POST   /api/health/throttle/{ai}    # Throttle AI
DELETE /api/health/throttle/{ai}    # Unthrottle AI
```

**Recovery APIs (4 endpoints):**
```
GET /api/recovery/stats?window={}        # Recovery statistics
GET /api/recovery/timeline?window={}     # Recovery events
GET /api/recovery/reliability?window={}  # Reliability scores
GET /api/recovery/health                 # Circuit breakers
```

**Polling intervals:**
- Health: 5s (critical, real-time)
- Recovery: 30s (analytics, historical)

---

### Migration Phases

| Phase | Task | Duration | Output |
|-------|------|----------|--------|
| 1 | Setup structure | 1h | Directories + files |
| 2 | Extract components | 2h | 4 shared components |
| 3 | Create hooks | 1.5h | 2 data hooks |
| 4 | Main component | 1.5h | index.tsx |
| 5 | Update routes | 0.5h | App.tsx changes |
| 6 | Testing | 1h | Test suite |
| 7 | Cleanup | 0.5h | Remove old files |
| **Total** | | **8.5h** | |

---

### Files to Create

```bash
# Main component
src/components/health-recovery/
  index.tsx                        # 120 lines
  types.ts                         # 40 lines

# Subcomponents
src/components/health-recovery/components/
  SystemHealthBanner.tsx           # 80 lines
  AIHealthCard.tsx                 # 120 lines
  TimelinePanel.tsx                # 100 lines
  ControlActions.tsx               # 60 lines

# Hooks
src/components/health-recovery/hooks/
  useHealthData.ts                 # 80 lines
  useRecoveryData.ts               # 80 lines

# Utilities
src/lib/utils/
  status-colors.ts                 # 20 lines
  time-format.ts                   # 25 lines
  recovery-parsers.ts              # 60 lines
```

---

### Files to Modify

```bash
src/App.tsx                       # Add route
src/components/layout/MainLayout.tsx  # Update nav
```

---

### Files to Remove (After Testing)

```bash
src/pages/RecoveryDashboard.tsx        # 439 lines
src/pages/HealthMonitoringPage.tsx     # 525 lines
```

---

## How to Use These Documents

### For Project Managers
1. Read **PHASE-3.5-SUMMARY.md** for overview
2. Review success criteria
3. Check timeline and resource allocation
4. Approve or request changes

### For Developers
1. Read **PHASE-3.5-SUMMARY.md** for context
2. Study **HEALTH-RECOVERY-DESIGN.md** sections 1-7
3. Follow migration plan (section 7)
4. Use component specs (section 3) as blueprint
5. Reference **HEALTH-RECOVERY-COMPARISON.md** for details

### For QA/Testers
1. Read **PHASE-3.5-SUMMARY.md** for features
2. Study **HEALTH-RECOVERY-DESIGN.md** section 8 (testing)
3. Use **HEALTH-RECOVERY-COMPARISON.md** for feature matrix
4. Create test cases based on success criteria

### For Designers
1. Review **HEALTH-RECOVERY-COMPARISON.md** for UI comparison
2. Study **HEALTH-RECOVERY-DESIGN.md** section 3 (components)
3. Validate merged layouts
4. Provide mockups if needed

---

## Testing Resources

### Test Coverage Targets

| Component | Unit | Integration | E2E | Target |
|-----------|------|-------------|-----|--------|
| SystemHealthBanner | ✓ | ✓ | - | 95% |
| AIHealthCard | ✓ | ✓ | - | 90% |
| TimelinePanel | ✓ | ✓ | - | 90% |
| ControlActions | ✓ | ✓ | - | 95% |
| useHealthData | ✓ | - | - | 100% |
| useRecoveryData | ✓ | - | - | 100% |
| Main dashboard | ✓ | ✓ | ✓ | 90% |
| **Overall** | | | | **>85%** |

---

### Test Scenarios

**Unit Tests:** Component rendering, state management, utility functions
**Integration Tests:** Data fetching, API integration, state merging
**E2E Tests:** User workflows, navigation, control actions

See **HEALTH-RECOVERY-DESIGN.md** section 8 for detailed test cases.

---

## Checklists

### Pre-Implementation Checklist
- [ ] All documents reviewed
- [ ] Architecture approved
- [ ] Timeline accepted
- [ ] Developer assigned
- [ ] Test environment ready

### Implementation Checklist
- [ ] Phase 1: Directory structure created
- [ ] Phase 2: Shared components extracted
- [ ] Phase 3: Hooks implemented
- [ ] Phase 4: Main component assembled
- [ ] Phase 5: Routes updated
- [ ] Phase 6: Tests passing
- [ ] Phase 7: Old files removed

### Post-Implementation Checklist
- [ ] All features working
- [ ] Tests passing (>85% coverage)
- [ ] Performance metrics met
- [ ] Documentation updated
- [ ] Backward compatibility verified
- [ ] Old routes redirect correctly
- [ ] No console errors
- [ ] Production deployment ready

---

## Related Documents

### Previous Phase Analysis
- **MONITORING-PAGES-COMPARISON.md** - 4-page consolidation analysis
  - Includes EventMonitoring, MessageMonitor, HealthMonitoring, IssueLog
  - Broader scope than Phase 3.5

### Other Migration Phases
- **PHASE-1-3-COMPLETION-REPORT.md** - Phase 1-3 results
- **PHASE-2.1-ANALYSIS-REPORT.md** - AI Worker consolidation
- **PHASE-3.1-SUMMARY.md** - Monitoring consolidation (if exists)

---

## FAQ

**Q: Which document should I read first?**
A: Start with PHASE-3.5-SUMMARY.md for overview, then dive into HEALTH-RECOVERY-DESIGN.md for details.

**Q: How is this different from MONITORING-PAGES-COMPARISON.md?**
A: That document analyzes 4 pages. Phase 3.5 focuses on 2 pages (Recovery + Health) only.

**Q: Do I need to read all documents?**
A: No. Project managers need summary only. Developers need design doc. QA needs comparison + design testing section.

**Q: Can I implement this in parallel with other phases?**
A: Yes, Phase 3.5 is independent. No conflicts with other consolidation work.

**Q: What if I find issues during implementation?**
A: Update HEALTH-RECOVERY-DESIGN.md and note changes in git commit. Keep docs in sync with code.

---

## Change Log

| Date | Version | Changes |
|------|---------|---------|
| 2025-11-27 | 1.0 | Initial design complete |

---

## Contacts

**Design Author:** NCO Dashboard Team
**Review Date:** 2025-11-27
**Status:** Ready for Implementation

---

**Navigation:**
- [Back to Migration Index](../analysis/INDEX.md)
- [Phase 3.5 Summary](PHASE-3.5-SUMMARY.md)
- [Full Design Document](HEALTH-RECOVERY-DESIGN.md)
- [Comparison Document](../analysis/HEALTH-RECOVERY-COMPARISON.md)
