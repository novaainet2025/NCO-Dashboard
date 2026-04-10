# Unified Monitoring Dashboard - Quick Start Guide

## Access the Dashboard

Navigate to: **http://localhost:6260/monitoring** (or your configured port)

From sidebar: Click **"Unified Monitoring"** (Shield icon)

---

## Tab Overview

### Events Tab (`?tab=events`)
**Real-time event monitoring with instant daemon death detection**

Features:
- Auto-Recovery Monitor status (running/stopped)
- Queue status for all AI daemons
- Event statistics dashboard
- Filterable event timeline

Filters:
- Event Type: daemon_starting, daemon_ready, daemon_death, daemon_recovered, etc.
- Daemon: gemini, codex, ollama, cursor-agent, claude-code
- Time Range: last hour, 24 hours, 7 days, all time

Use Cases:
- Monitor daemon health in real-time
- Track auto-recovery events
- Investigate daemon failures
- View queue backlogs

---

### Messages Tab (`?tab=messages`)
**AI message tracking and workflow monitoring**

Features:
- AI queue status grid (8 AI agents)
- Message activity timeline by task
- Task grouping with expand/collapse
- Real-time SSE streaming
- Detailed message inspection

Filters:
- Search: text search across messages, AI names, task IDs
- AI Filter: claude, gemini, codex, ollama, cursor-agent
- Status Filter: sent, delivered, completed, pending, failed

Use Cases:
- Track AI collaboration workflows
- Debug message delivery issues
- Monitor task communication patterns
- View queue health status

---

### Health Tab (`?tab=health`)
**Predictive AI daemon health monitoring**

Features:
- Failure probability gauges per AI
- Health status cards (healthy/warning/critical)
- Manual restart/throttle controls
- Recent alerts timeline
- Daemon heartbeat tracking

Actions Available:
- Restart: Manually restart any AI daemon
- Throttle: Temporarily slow down requests (60-1800s)
- Unthrottle: Remove throttling

Use Cases:
- Monitor AI daemon health proactively
- Take manual remediation actions
- View failure predictions
- Track restart history

---

### Issues Tab (`?tab=issues`)
**System issue log tracking and resolution**

Features:
- Issue list with severity/status badges
- Multi-filter search (category, severity, status, reporter)
- Issue content viewer with markdown rendering
- Auto-refresh (10s interval)

Filters:
- Search: text search in title/description
- Category: bug, feature, monitoring, system, etc.
- Severity: P0 (critical), P1 (high), P2 (medium), P3 (low)
- Status: Open, In Progress, Resolved, Fixed
- Reporter: Filter by who reported the issue

Use Cases:
- Track system issues and bugs
- Monitor issue resolution progress
- Filter by severity for priority
- Review historical issues

---

## Navigation Tips

### URL-Based Navigation
You can bookmark specific tabs:
```
/monitoring?tab=events     # Events tab
/monitoring?tab=messages   # Messages tab
/monitoring?tab=health     # Health tab
/monitoring?tab=issues     # Issues tab
```

### Keyboard Navigation
- Click tab headers to switch tabs
- Use browser back/forward buttons (URL state preserved)

### Quick Actions
Each tab has contextual actions:
- Events: "View Details" button for event inspection
- Messages: "View Details" button for task details
- Health: "Restart" and "Throttle/Unthrottle" buttons
- Issues: Click issue to view full content

---

## Common Workflows

### Workflow 1: Investigate Daemon Failure
1. Go to **Events Tab**
2. Filter by "daemon_death" event type
3. Click "View Details" on failed daemon
4. Switch to **Health Tab**
5. Check failure probability of that daemon
6. Consider manual restart if needed

### Workflow 2: Debug Task Communication
1. Go to **Messages Tab**
2. Search for task ID or AI name
3. Expand task group to see timeline
4. Click "Show Details" on specific messages
5. Inspect message content and errors
6. Switch to **Events Tab** to see related events

### Workflow 3: Monitor System Health
1. Go to **Health Tab**
2. Review all AI daemon gauges
3. Check Recent Alerts section
4. If warning/critical: consider throttling or restart
5. Switch to **Events Tab** to see auto-recovery actions

### Workflow 4: Track Issue Resolution
1. Go to **Issues Tab**
2. Filter by severity (P0/P1 for high priority)
3. Filter by status "Open" or "In Progress"
4. Click issue to read details
5. Update filters to track resolution over time

---

## Real-Time Updates

### Events Tab
- Polls every 30 seconds
- Refresh manually via filters

### Messages Tab
- SSE streaming for instant updates
- Queue status refreshes every 10 seconds

### Health Tab
- Refreshes every 5 seconds
- No flickering (optimized state updates)

### Issues Tab
- Auto-refresh every 10 seconds (if enabled)
- Manual refresh button available

---

## Status Indicators

### Color Coding
- Green: Healthy, success, normal
- Yellow: Warning, moderate issues
- Red: Critical, errors, failures
- Blue: Info, neutral status
- Gray: Unknown, not configured

### Queue Status
- < 50 tasks: Green (normal)
- 50-99 tasks: Yellow (warning)
- 100+ tasks: Red (overloaded)

### Health Status
- Failure Probability < 50%: Green (healthy)
- Failure Probability 50-69%: Yellow (warning)
- Failure Probability 70%+: Red (critical)

---

## Troubleshooting

### Tab Not Loading
- Check NCO backend is running (localhost:6200)
- Check browser console for API errors
- Verify network connectivity

### No Real-Time Updates
- Events Tab: Check polling interval (30s)
- Messages Tab: Check SSE connection (/api/monitor/stream)
- Health Tab: Check refresh interval (5s)
- Issues Tab: Enable auto-refresh checkbox

### Empty Data
- Events Tab: No events recorded yet (normal on fresh install)
- Messages Tab: No AI communication yet
- Health Tab: Health daemon not configured
- Issues Tab: No issues logged yet

---

## API Endpoints Reference

### Events
- GET `/api/monitoring/auto-recovery-status` - Auto-recovery status
- GET `/api/tasks/queue/summary` - Queue summary
- GET `/api/monitoring/events` - Event list

### Messages
- GET `/api/monitor/activities` - Message activities
- GET `/api/monitor/queues` - Queue status
- SSE `/api/monitor/stream` - Real-time stream

### Health
- GET `/api/health/status` - Health status
- GET `/api/health/alerts` - Recent alerts
- POST `/api/health/restart` - Restart daemon
- POST `/api/health/throttle/:ai` - Throttle AI

### Issues
- GET `/api/issue-log` - Issue list
- GET `/api/issue-log/:filename` - Issue content

---

## Feedback & Support

For issues or feature requests related to Unified Monitoring Dashboard:
1. Check PHASE3-1-IMPLEMENTATION-REPORT.md for technical details
2. Create an issue in NCO Dashboard repository
3. Include tab name, browser, and error messages

---

**Version**: Phase 3.1
**Last Updated**: 2025-11-27
**Maintained By**: NCO Dashboard Team
