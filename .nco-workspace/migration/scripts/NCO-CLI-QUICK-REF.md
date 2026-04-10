# NCO CLI Quick Reference

## Installation

```bash
cd /mnt/d/NCO-Dashboard/.nco-workspace/migration/scripts
sudo bash install-nco-cli.sh
```

## Essential Commands

| Command | Description | Example |
|---------|-------------|---------|
| `nco start <ai>` | Start AI daemon | `nco start gemini` |
| `nco stop <ai\|all>` | Stop AI daemon(s) | `nco stop all` |
| `nco restart <ai>` | Restart AI daemon | `nco restart codex` |
| `nco status` | Show system status | `nco status` |
| `nco send <ai> <msg>` | Send task to AI | `nco send gemini "task"` |
| `nco broadcast <msg>` | Send to all AIs | `nco broadcast "review code"` |
| `nco logs <ai>` | View AI logs | `nco logs gemini` |
| `nco health` | Health check | `nco health` |
| `nco help` | Show help | `nco help` |

## Supported AIs

- `gemini` - Google Gemini
- `codex` - OpenAI Codex
- `ollama` - Local Ollama
- `claude-code` - Anthropic Claude Code
- `copilot` - GitHub Copilot
- `cursor-agent` - Cursor AI

## Send Options

- `--async` - Async mode (default, for complex tasks)
- `--sync` - Sync mode (for simple queries)
- `--no-wait` - Fire-and-forget (with --async)

## Common Workflows

### Start Fresh
```bash
nco status          # Check current state
nco start all       # Start all daemons
nco health          # Verify health
```

### Send Task
```bash
nco start gemini                                    # Ensure daemon running
nco send gemini "Implement user auth" --async      # Send task
nco logs gemini                                     # Monitor progress
```

### Code Review
```bash
nco broadcast "Review PR #123 for security issues"  # Send to all
nco logs gemini                                      # Check responses
nco logs codex
```

### Troubleshoot
```bash
nco health           # Check system
nco restart codex    # Restart daemon
nco logs codex       # View errors
```

## Environment

```bash
# Set custom IPC-Redis location
export IPC_REDIS_ROOT=/path/to/ipc-redis
```

## Files

- **Installed:** `/usr/local/bin/nco`
- **Logs:** `/tmp/ai-daemon-<ai>-console.log`
- **PIDs:** `/tmp/ai-daemon-<ai>.pid`

## Comparison

### Old Way (IPC-Redis)
```bash
cd /mnt/d/ipc-redis
bash src/start-ai.sh gemini
bash src/send.sh gemini "task" --async
tail -f /tmp/ai-daemon-gemini-console.log
```

### New Way (NCO CLI)
```bash
nco start gemini
nco send gemini "task" --async
nco logs gemini
```

## Quick Tips

✅ **Always check status first:** `nco status`
✅ **Use async for complex tasks:** `--async`
✅ **Use sync for quick queries:** `--sync`
✅ **Monitor with logs:** `nco logs <ai>`
✅ **Fire-and-forget long tasks:** `--async --no-wait`
✅ **Check health regularly:** `nco health`

## Troubleshooting

| Problem | Solution |
|---------|----------|
| Command not found | Add `/usr/local/bin` to PATH |
| IPC-Redis not found | Set `IPC_REDIS_ROOT` environment variable |
| Daemon won't start | Check Redis: `redis-cli PING` |
| Permission denied | Use `sudo` for installation |

## Integration

**NCO Dashboard:** `http://localhost:6260` (dev) or `http://localhost:6200` (prod)

Tasks sent via CLI appear in dashboard for monitoring.

---

**Full Documentation:** See `NCO-CLI-README.md`
