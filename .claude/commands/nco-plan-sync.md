# NCO 플랜 동기화


## 사용 예시

```bash
# 그냥 실행 - Claude Code 플랜을 NCO 대시보드와 동기화합니다
/nco-plan-sync
```

> **옵션 없음** - 양방향 동기화를 수행합니다. Claude Code의 플랜 → 대시보드, 대시보드 → Claude Code.

Sync Claude Code plans with NCO Dashboard.

## What This Does

1. **Pull from Claude**: Import all plan.md files from `~/.claude/plans/` to NCO Dashboard
2. **Push to Claude**: Export NCO Dashboard plans back to Claude plan files
3. **Detect Conflicts**: Identify any sync conflicts between sources

## Usage

Run `/nco-plan-sync` to:
- Sync all Claude Code plan files to the NCO Dashboard
- Display sync status and any conflicts

## Sync Flow

```
~/.claude/plans/*.md  ←→  NCO Dashboard (localhost:6260/plan)
                      ↑
                      └── bidirectional sync
```

## Implementation

```bash
# Sync Claude plans to NCO Dashboard
curl -X POST http://localhost:6260/api/plans/sync

# Check sync status
curl http://localhost:6260/api/plans/sync/status

# List available Claude plans
curl http://localhost:6260/api/plans/sync/claude-plans

# Push specific plan to Claude
curl -X POST http://localhost:6260/api/plans/sync/push/{planId}

# Pull specific plan from Claude
curl http://localhost:6260/api/plans/sync/pull/{filename}
```

## Auto-Sync

Plans are automatically synced:
- **On session start**: via `session-start.sh` hook
- **After each turn**: via `end-of-turn-check.sh` hook
- **On Dashboard load**: via frontend sync on page mount

## Conflict Resolution

When conflicts are detected:
1. CLI changes within 5 seconds take priority
2. Version numbers compared for older conflicts
3. Manual resolution available via Dashboard UI
