# NCO Recovery System

## Overview

Complete backup, restore, and bootstrap system for NCO (Neural CLI Orchestrator). Designed to handle WSL reinstallation scenarios with one-click recovery.

## Quick Reference

| Command | Description |
|---------|-------------|
| `./nco-backup.sh` | Full system backup |
| `./nco-restore.sh` | Interactive restore |
| `./nco-bootstrap.sh` | Fresh WSL setup |
| `./nco-auto-backup.sh` | Cron-based auto backup |
| `./nco-verify.sh` | Installation verification |

## Installed Components

Bootstrap script (`nco-bootstrap.sh`) installs the following:

| Component | Installation Method |
|-----------|---------------------|
| Node.js 20 | nvm |
| Redis | apt + AOF persistence |
| PM2 | npm global |
| SQLite3 | apt |
| Claude Code | npm (`@anthropic-ai/claude-code`) |
| Gemini CLI | npm / pip |
| Codex CLI | npm (`@openai/codex`) |
| GitHub Copilot | gh extension |
| Cursor Agent | npm / AppImage / snap |
| Ollama | **Windows install** (NOT WSL) |

## Backup Location

All backups are stored on **Windows side** to survive WSL reinstallation:

```
D:\NCO-Backups\
├── latest/           # Most recent backup
│   ├── db/           # SQLite database
│   ├── redis/        # Redis AOF/RDB
│   ├── workspace/    # .nco-workspace
│   ├── backend/      # NCO backend config
│   ├── system/       # Shell configs, package lists
│   └── MANIFEST.json # Backup metadata
├── daily/            # Daily archives (7 days)
├── archive/          # Manual archives (30 days)
└── cron.log          # Auto-backup logs
```

## Scenarios

### 1. WSL Broken / Need Reinstall

```bash
# After reinstalling WSL Ubuntu:

# Step 1: Run bootstrap (installs everything)
bash /mnt/d/NCO-Dashboard/scripts/recovery/nco-bootstrap.sh

# Step 2: Reload shell
source ~/.bashrc

# Step 3: Restore data
bash /mnt/d/NCO-Dashboard/scripts/recovery/nco-restore.sh --full

# Step 4: Start NCO
nco-start
```

### 2. Data Corruption / Need Fresh Start

```bash
# Restore only database
./nco-restore.sh --db-only

# Restore only Redis
./nco-restore.sh --redis-only

# Restore from specific archive
./nco-restore.sh --from-archive /mnt/d/NCO-Backups/archive/nco_backup_20241218_120000.tar.gz
```

### 3. Regular Backup

```bash
# Manual full backup
./nco-backup.sh

# Quick backup (database only)
./nco-backup.sh --quick

# Database only
./nco-backup.sh --db-only
```

### 4. Verify Installation

```bash
# Check all components
./nco-verify.sh

# With fix suggestions
./nco-verify.sh --fix

# JSON output (for automation)
./nco-verify.sh --json
```

## Automatic Backups

The bootstrap script configures a cron job for daily backups at 3 AM:

```bash
# View cron
crontab -l

# Manual cron setup
(crontab -l 2>/dev/null; echo "0 3 * * * /mnt/d/NCO-Dashboard/scripts/recovery/nco-auto-backup.sh --quiet") | crontab -
```

## What Gets Backed Up

### Database (SQLite)
- `db/nco.db` - All persistent data
- Tables: Task, Issue, ChatSession, ChatMessage, RateLimitHistory, AIProvider, etc.

### Redis
- `appendonly.aof` - AOF persistence file
- `dump.rdb` - RDB snapshot
- BullMQ queue states

### Workspace
- `.nco-workspace/` - All configuration
- AI provider settings
- Skills, plugins, tasks
- Security configs

### Backend
- `/opt/neural-cli-orchestrator/` config
- ecosystem.config.cjs
- Source files

### System
- `.bashrc` shell config
- npm global packages list
- pip packages list
- AI CLI versions
- crontab

## Recovery Checklist

After WSL reinstall, verify:

- [ ] Node.js 18+ installed
- [ ] npm working
- [ ] Redis running
- [ ] PM2 installed
- [ ] SQLite installed
- [ ] NCO backend at `/opt/neural-cli-orchestrator`
- [ ] Database integrity OK
- [ ] All AI CLIs installed (or marked as pending)

Run `./nco-verify.sh` to check all at once.

## AI CLI Installation Notes

| AI | Installation Method | Notes |
|----|---------------------|-------|
| Claude Code | `npm install -g @anthropic-ai/claude-code` | Requires API key |
| Gemini | `npm` or `pip` | Google API key |
| Codex | `npm install -g @openai/codex` | OpenAI API key |
| Copilot | `gh extension install github/gh-copilot` | Requires `gh auth login` |
| Cursor Agent | AppImage / npm / snap | Auto-installed by bootstrap |
| **Ollama** | **Windows Install** | NOT in WSL! Uses Windows path |

### Cursor Agent Installation Details

The bootstrap script tries multiple methods in order:

1. **npm** (preferred): `npm install -g cursor-agent`
2. **AppImage** (fallback): Downloads from cursor.sh to `~/.local/bin/`
3. **Manual alternatives**:
   ```bash
   # Via snap
   sudo snap install cursor --classic

   # Via AppImage (manual)
   curl -fsSL "https://downloader.cursor.sh/linux/appImage/x64" -o ~/.local/bin/cursor.AppImage
   chmod +x ~/.local/bin/cursor.AppImage
   ln -sf ~/.local/bin/cursor.AppImage ~/.local/bin/cursor
   ```

**Note**: Cursor agent commands are available as `cursor` after installation.

### Ollama Windows Path
```bash
/mnt/c/Users/lovecat/AppData/Local/Programs/Ollama/ollama.exe
```

## Troubleshooting

### Backup fails with permission error
```bash
sudo chown -R $USER:$USER /mnt/d/NCO-Backups
```

### Redis won't start after restore
```bash
# Kill any stuck Redis
redis-cli SHUTDOWN NOSAVE 2>/dev/null
pkill redis-server

# Start fresh with AOF
redis-server --daemonize yes --appendonly yes --dir /mnt/d/NCO-Dashboard
```

### Database locked
```bash
# Stop all NCO services first
pm2 stop all
pkill -f vite

# Then restore
./nco-restore.sh --db-only
```

### PM2 processes won't start
```bash
# Clear PM2 state
pm2 delete all
pm2 kill

# Restart
pm2 resurrect
# or
cd /opt/neural-cli-orchestrator && pm2 start ecosystem.config.cjs
```

## File Permissions

After restore, ensure correct permissions:

```bash
# NCO Backend
sudo chown -R $USER:$USER /opt/neural-cli-orchestrator

# Dashboard (should be fine on Windows mount)
chmod +x /mnt/d/NCO-Dashboard/scripts/recovery/*.sh
```

## Migration Notes

When moving to a new machine:

1. Copy entire `D:\NCO-Backups\` folder
2. Copy `D:\NCO-Dashboard\` folder
3. Install WSL Ubuntu
4. Run bootstrap
5. Run restore
6. Reconfigure API keys (stored in environment, not backed up)

## Security

- API keys are NOT backed up (security risk)
- After restore, reconfigure:
  - `ANTHROPIC_API_KEY`
  - `GOOGLE_API_KEY`
  - `OPENAI_API_KEY`
  - `gh auth login` for Copilot
