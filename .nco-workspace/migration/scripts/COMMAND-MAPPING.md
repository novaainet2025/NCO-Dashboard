# NCO CLI Command Mapping

## IPC-Redis → NCO CLI Translation Guide

This document shows how old IPC-Redis commands map to new NCO CLI commands.

## Command Mappings

### Starting AI Daemons

| IPC-Redis (Old) | NCO CLI (New) |
|----------------|---------------|
| `cd /mnt/d/ipc-redis && bash src/start-ai.sh gemini` | `nco start gemini` |
| `bash /mnt/d/ipc-redis/src/start-ai.sh codex` | `nco start codex` |
| `bash src/start-ai.sh ollama` (from IPC dir) | `nco start ollama` |
| Start all manually (loop through AIs) | `nco start all` |

### Stopping AI Daemons

| IPC-Redis (Old) | NCO CLI (New) |
|----------------|---------------|
| `cd /mnt/d/ipc-redis && bash src/stop-ai.sh gemini` | `nco stop gemini` |
| `bash /mnt/d/ipc-redis/src/stop-ai.sh codex` | `nco stop codex` |
| Stop all manually (loop through AIs) | `nco stop all` |

### Restarting Daemons

| IPC-Redis (Old) | NCO CLI (New) |
|----------------|---------------|
| `bash src/stop-ai.sh gemini && sleep 2 && bash src/start-ai.sh gemini` | `nco restart gemini` |
| Manual restart sequence | `nco restart all` |

### Checking Status

| IPC-Redis (Old) | NCO CLI (New) |
|----------------|---------------|
| `bash src/health-check.sh` | `nco status` |
| `ps aux \| grep ai-daemon` | `nco status` |
| Multiple manual checks | `nco status` |

### Sending Messages

| IPC-Redis (Old) | NCO CLI (New) |
|----------------|---------------|
| `bash src/send.sh gemini "task" --async` | `nco send gemini "task" --async` |
| `bash src/send.sh codex "query" --sync` | `nco send codex "query" --sync` |
| `bash src/send.sh ollama "task" --async --no-wait` | `nco send ollama "task" --async --no-wait` |

### Broadcasting

| IPC-Redis (Old) | NCO CLI (New) |
|----------------|---------------|
| `bash scripts/broadcast.sh "message"` | `nco broadcast "message"` |
| `bash /mnt/d/ipc-redis/scripts/broadcast.sh "msg" --async` | `nco broadcast "msg" --async` |

### Viewing Logs

| IPC-Redis (Old) | NCO CLI (New) |
|----------------|---------------|
| `tail -f /tmp/ai-daemon-gemini-console.log` | `nco logs gemini` |
| `tail -f /tmp/ai-daemon-codex-console.log` | `nco logs codex` |
| `tail -100 /tmp/ai-daemon-ollama-console.log` | `nco logs ollama` (then Ctrl+C) |

### Health Check

| IPC-Redis (Old) | NCO CLI (New) |
|----------------|---------------|
| `bash src/health-check.sh` | `nco health` |
| `cd /mnt/d/ipc-redis && bash src/health-check.sh` | `nco health` |

### Getting Help

| IPC-Redis (Old) | NCO CLI (New) |
|----------------|---------------|
| `bash src/send.sh` (to see usage) | `nco help` |
| `bash src/start-ai.sh` (to see usage) | `nco help` |
| Read script comments | `nco help` |

## Command Length Comparison

### Character Count Reduction

| Operation | Old Length | New Length | Savings |
|-----------|------------|------------|---------|
| Start daemon | 52 chars | 15 chars | 71% shorter |
| Stop daemon | 51 chars | 14 chars | 73% shorter |
| Send message | 45 chars | 28 chars | 38% shorter |
| View logs | 44 chars | 15 chars | 66% shorter |
| Health check | 37 chars | 10 chars | 73% shorter |

### Example Calculations

**Start Gemini:**
- Old: `cd /mnt/d/ipc-redis && bash src/start-ai.sh gemini` (52 chars)
- New: `nco start gemini` (16 chars)
- **Reduction: 69%**

**View Logs:**
- Old: `tail -f /tmp/ai-daemon-gemini-console.log` (44 chars)
- New: `nco logs gemini` (16 chars)
- **Reduction: 64%**

## Workflow Comparison

### Scenario 1: Start System and Send Task

**IPC-Redis (Old):**
```bash
cd /mnt/d/ipc-redis
bash src/start-ai.sh gemini
bash src/health-check.sh
bash src/send.sh gemini "Analyze authentication system" --async
tail -f /tmp/ai-daemon-gemini-console.log
```
**Total: 5 commands, ~200 characters**

**NCO CLI (New):**
```bash
nco start gemini
nco health
nco send gemini "Analyze authentication system" --async
nco logs gemini
```
**Total: 4 commands, ~110 characters (45% reduction)**

### Scenario 2: Restart All Daemons

**IPC-Redis (Old):**
```bash
cd /mnt/d/ipc-redis
bash src/stop-ai.sh gemini
bash src/stop-ai.sh codex
bash src/stop-ai.sh ollama
bash src/stop-ai.sh claude-code
bash src/stop-ai.sh cursor-agent
sleep 2
bash src/start-ai.sh gemini
bash src/start-ai.sh codex
bash src/start-ai.sh ollama
bash src/start-ai.sh claude-code
bash src/start-ai.sh cursor-agent
bash src/health-check.sh
```
**Total: 13 commands, ~550 characters**

**NCO CLI (New):**
```bash
nco restart all
nco health
```
**Total: 2 commands, ~25 characters (95% reduction!)**

### Scenario 3: Broadcast and Monitor

**IPC-Redis (Old):**
```bash
cd /mnt/d/ipc-redis
bash scripts/broadcast.sh "Review code for security issues"
tail -f /tmp/ai-daemon-gemini-console.log &
tail -f /tmp/ai-daemon-codex-console.log &
tail -f /tmp/ai-daemon-claude-code-console.log &
```
**Total: 5 commands, ~250 characters**

**NCO CLI (New):**
```bash
nco broadcast "Review code for security issues"
nco logs gemini    # View one at a time
nco logs codex
nco logs claude-code
```
**Total: 4 commands, ~120 characters (52% reduction)**

## Path Independence

### IPC-Redis (Old)
- Must navigate to `/mnt/d/ipc-redis` or use absolute paths
- Scripts must be referenced relative to project root
- Requires knowledge of internal directory structure

### NCO CLI (New)
- Works from **any directory**
- No need to know internal structure
- Simple, memorable command: `nco`

## Example: Working from Different Directories

### Old Way
```bash
# From home directory
cd /mnt/d/ipc-redis
bash src/start-ai.sh gemini
cd ~  # Back to home

# From project directory
bash /mnt/d/ipc-redis/src/send.sh gemini "task"

# From anywhere
/mnt/d/ipc-redis/src/health-check.sh
```

### New Way
```bash
# From home directory
nco start gemini

# From project directory
nco send gemini "task"

# From anywhere
nco health
```

## Memorability Comparison

### Commands You Need to Remember

**IPC-Redis (Old):**
- `/mnt/d/ipc-redis` - Installation path
- `src/start-ai.sh` - Start script location
- `src/stop-ai.sh` - Stop script location
- `src/send.sh` - Send script location
- `src/health-check.sh` - Health check location
- `scripts/broadcast.sh` - Broadcast location
- `/tmp/ai-daemon-<ai>-console.log` - Log file pattern
- PID file locations
- Flag syntax for each script

**NCO CLI (New):**
- `nco` - Main command
- 9 subcommands: start, stop, restart, status, send, broadcast, logs, health, help
- 3 flags: --async, --sync, --no-wait
- That's it!

## Migration Examples

### Example 1: Developer Script Migration

**Old Script:**
```bash
#!/bin/bash
cd /mnt/d/ipc-redis
bash src/start-ai.sh gemini
bash src/start-ai.sh codex
bash src/health-check.sh
bash src/send.sh gemini "Daily analysis task" --async
```

**New Script:**
```bash
#!/bin/bash
nco start gemini
nco start codex
nco health
nco send gemini "Daily analysis task" --async
```

### Example 2: Cron Job Migration

**Old Cron:**
```bash
0 9 * * * cd /mnt/d/ipc-redis && bash src/send.sh gemini "Morning briefing" --async
```

**New Cron:**
```bash
0 9 * * * nco send gemini "Morning briefing" --async
```

### Example 3: Alias Migration

**Old Aliases:**
```bash
alias ipc-start='cd /mnt/d/ipc-redis && bash src/start-ai.sh'
alias ipc-stop='cd /mnt/d/ipc-redis && bash src/stop-ai.sh'
alias ipc-send='cd /mnt/d/ipc-redis && bash src/send.sh'
alias ipc-logs='tail -f /tmp/ai-daemon-gemini-console.log'
```

**New Aliases (if needed):**
```bash
# No aliases needed! Commands are already short
# But you can create convenience aliases:
alias ns='nco start'
alias nsend='nco send'
alias nlogs='nco logs'
```

## Quick Reference Card

### Most Common Commands

| Need | Old (character count) | New (character count) |
|------|----------------------|---------------------|
| Start Gemini | `cd /mnt/d/ipc-redis && bash src/start-ai.sh gemini` (52) | `nco start gemini` (16) |
| Stop all | Loop through 5+ stop commands (~250) | `nco stop all` (12) |
| Check status | `bash src/health-check.sh` (25) | `nco status` (10) |
| Send task | `bash src/send.sh gemini "task" --async` (40+) | `nco send gemini "task" --async` (35) |
| View logs | `tail -f /tmp/ai-daemon-gemini-console.log` (44) | `nco logs gemini` (16) |

### Time Savings

Assuming average typing speed of 40 WPM (200 characters per minute):

| Task | Old Time | New Time | Saved |
|------|----------|----------|-------|
| Single operation | ~15 sec | ~5 sec | 67% |
| Daily workflow (10 ops) | ~150 sec | ~50 sec | 67% |
| Weekly (50 ops) | ~750 sec (12.5 min) | ~250 sec (4.2 min) | 8.3 min/week |
| Monthly (200 ops) | ~3000 sec (50 min) | ~1000 sec (16.7 min) | 33.3 min/month |

## Summary

### Key Improvements

1. **Simplicity**: `nco` instead of `cd /mnt/d/ipc-redis && bash src/...`
2. **Consistency**: All commands follow `nco <verb> <target>` pattern
3. **Portability**: Works from any directory
4. **Memorability**: 9 intuitive commands vs. complex paths
5. **Efficiency**: 45-95% character reduction
6. **Time Savings**: ~67% faster on average

### Migration Path

1. **Immediate**: Start using NCO CLI for new operations
2. **Short-term**: Update aliases and shortcuts
3. **Medium-term**: Update scripts and automation
4. **Long-term**: Fully deprecate direct IPC-Redis script calls

### Backward Compatibility

- IPC-Redis scripts still work as before
- NCO CLI is a wrapper, not a replacement
- Can use both simultaneously during migration
- No breaking changes to existing workflows
