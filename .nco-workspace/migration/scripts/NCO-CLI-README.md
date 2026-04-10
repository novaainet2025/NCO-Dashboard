# NCO CLI Wrapper Documentation

## Overview

The **NCO CLI** is a unified command-line interface for the Neural CLI Orchestrator (NCO) that wraps the existing IPC-Redis infrastructure with simplified, user-friendly commands.

## Features

- **Simplified Commands**: Use `nco` instead of navigating to IPC-Redis scripts
- **Unified Interface**: All NCO operations through a single command
- **Colored Output**: Clear, readable status messages
- **Workspace-Aware**: Automatically detects and uses workspace context
- **Error Handling**: Comprehensive validation and helpful error messages

## Installation

### Prerequisites

1. **IPC-Redis Installation**: NCO CLI requires IPC-Redis to be installed
   - Default location: `/mnt/d/ipc-redis`
   - Custom location: Set `IPC_REDIS_ROOT` environment variable

2. **Redis Server**: Running Redis instance (required by IPC-Redis)

3. **Root Access**: Installation requires sudo/root privileges

### Installation Steps

```bash
# Navigate to the scripts directory
cd /mnt/d/NCO-Dashboard/.nco-workspace/migration/scripts

# Run installation with sudo
sudo bash install-nco-cli.sh
```

### Custom IPC-Redis Location

If IPC-Redis is installed at a custom location:

```bash
# Set environment variable before installation
export IPC_REDIS_ROOT=/path/to/ipc-redis
sudo -E bash install-nco-cli.sh
```

Or the installer will prompt you to enter the path during installation.

### Verification

After installation, verify the NCO CLI is working:

```bash
# Check if nco command is available
nco help

# Run health check
nco health

# Check system status
nco status
```

## Commands Reference

### 1. Start AI Daemon

Start a specific AI daemon:

```bash
nco start <ai>
```

**Examples:**
```bash
# Start Gemini daemon
nco start gemini

# Start all daemons
nco start all
```

**Supported AIs:**
- `gemini` - Google Gemini
- `codex` - OpenAI Codex
- `ollama` - Local Ollama models
- `claude-code` - Anthropic Claude Code
- `copilot` - GitHub Copilot
- `cursor-agent` - Cursor AI Agent

### 2. Stop AI Daemon

Stop a specific AI daemon or all daemons:

```bash
nco stop <ai|all>
```

**Examples:**
```bash
# Stop Gemini daemon
nco stop gemini

# Stop all daemons
nco stop all
```

### 3. Restart AI Daemon

Restart a specific AI daemon or all daemons:

```bash
nco restart <ai|all>
```

**Examples:**
```bash
# Restart Codex daemon
nco restart codex

# Restart all daemons
nco restart all
```

### 4. System Status

Check the status of all AI daemons and Redis:

```bash
nco status
```

**Output includes:**
- Redis status
- Each AI daemon status (running/stopped)
- Process ID (PID) and uptime for running daemons
- Workspace information (if applicable)

### 5. Send Message to AI

Send a task/message to a specific AI:

```bash
nco send <ai> <message> [options]
```

**Options:**
- `--async` - Use async mode (default, recommended for complex tasks)
- `--sync` - Use sync mode (for simple queries)
- `--no-wait` - Fire-and-forget mode (with `--async`)

**Examples:**
```bash
# Send task to Gemini (async mode)
nco send gemini "Analyze the authentication system"

# Send simple query (sync mode)
nco send codex "What is the purpose of this function?" --sync

# Fire-and-forget mode (create task and exit immediately)
nco send ollama "Analyze entire codebase" --async --no-wait
```

### 6. Broadcast Message

Send a message to all AI agents simultaneously:

```bash
nco broadcast <message> [options]
```

**Options:**
- `--async` - Use async mode (default)
- `--sync` - Use sync mode

**Examples:**
```bash
# Broadcast to all AIs
nco broadcast "Review the code for security vulnerabilities"

# Sync broadcast
nco broadcast "Quick status check" --sync
```

### 7. View Logs

View real-time logs for a specific AI daemon:

```bash
nco logs <ai>
```

**Examples:**
```bash
# View Gemini logs
nco logs gemini

# View Claude Code logs
nco logs claude-code
```

**Note:** Press `Ctrl+C` to exit log viewing.

### 8. Health Check

Run comprehensive health check on the entire NCO system:

```bash
nco health
```

**Checks performed:**
- Redis server status
- Memory usage
- Connected clients
- AI daemon status
- Rate limiting status
- Queue status

### 9. Help

Display help information:

```bash
nco help
# or
nco --help
# or
nco -h
```

## Environment Variables

### IPC_REDIS_ROOT

Specifies the location of the IPC-Redis installation.

```bash
# Set for current session
export IPC_REDIS_ROOT=/custom/path/to/ipc-redis

# Set permanently (add to ~/.bashrc or ~/.zshrc)
echo 'export IPC_REDIS_ROOT=/custom/path/to/ipc-redis' >> ~/.bashrc
source ~/.bashrc
```

**Default:** `/mnt/d/ipc-redis`

## Workflow Examples

### Example 1: Starting Fresh

```bash
# Check system status
nco status

# Start all AI daemons
nco start all

# Verify all daemons are running
nco health

# Send a test task
nco send gemini "Hello, please confirm you're operational"
```

### Example 2: Development Workflow

```bash
# Start specific AI for development
nco start gemini

# Send implementation task
nco send gemini "Implement user authentication with JWT tokens" --async

# Monitor progress
nco logs gemini
```

### Example 3: Code Review Workflow

```bash
# Ensure all AIs are running
nco status

# Broadcast code review request
nco broadcast "Review the latest changes in pull request #123"

# Check individual AI responses
nco logs gemini
nco logs codex
```

### Example 4: Troubleshooting

```bash
# Check system health
nco health

# Restart problematic daemon
nco restart codex

# View logs for errors
nco logs codex

# Stop all and restart fresh
nco stop all
sleep 2
nco start all
```

## Comparison: IPC-Redis vs NCO CLI

### Before (IPC-Redis):

```bash
# Navigate to IPC-Redis directory
cd /mnt/d/ipc-redis

# Start daemon
bash src/start-ai.sh gemini

# Send message
bash src/send.sh gemini "task description" --async

# View logs
tail -f /tmp/ai-daemon-gemini-console.log

# Check health
bash src/health-check.sh
```

### After (NCO CLI):

```bash
# Work from any directory
nco start gemini
nco send gemini "task description" --async
nco logs gemini
nco health
```

## Troubleshooting

### Command Not Found

**Problem:** `nco: command not found`

**Solution:**
1. Ensure `/usr/local/bin` is in your PATH:
   ```bash
   echo $PATH | grep -q "/usr/local/bin" || echo "Add /usr/local/bin to PATH"
   ```

2. Add to PATH if missing:
   ```bash
   export PATH="/usr/local/bin:$PATH"
   echo 'export PATH="/usr/local/bin:$PATH"' >> ~/.bashrc
   ```

### IPC-Redis Not Found

**Problem:** `Error: IPC-Redis not found`

**Solution:**
1. Set the correct IPC-Redis location:
   ```bash
   export IPC_REDIS_ROOT=/path/to/ipc-redis
   ```

2. Reinstall NCO CLI with correct path:
   ```bash
   sudo -E bash install-nco-cli.sh
   ```

### Daemon Won't Start

**Problem:** Daemon fails to start

**Solution:**
1. Check Redis is running:
   ```bash
   redis-cli PING
   ```

2. Check for existing processes:
   ```bash
   ps aux | grep ai-daemon
   ```

3. Clean up stale PID files:
   ```bash
   rm /tmp/ai-daemon-*.pid
   ```

4. Try restarting:
   ```bash
   nco restart <ai>
   ```

### Permission Denied

**Problem:** `Permission denied` when installing

**Solution:**
```bash
# Use sudo
sudo bash install-nco-cli.sh

# Or run as root
su -
bash install-nco-cli.sh
```

## Advanced Usage

### Workspace-Specific Operations

NCO CLI automatically detects workspace context:

```bash
# From project directory with .ipc-redis/ workspace
cd /path/to/my-project
nco status  # Shows workspace-specific status
nco send gemini "task"  # Uses workspace context
```

### Custom Task Routing

Use the underlying auto-routing feature:

```bash
# Let NCO choose the best AI
nco send auto "Implement authentication system" --auto-route
```

### Fire-and-Forget for Long Tasks

For tasks that take a long time:

```bash
# Create task and exit immediately
nco send ollama "Analyze entire codebase for patterns" --async --no-wait

# Check status later
nco status

# View results in dashboard
# http://localhost:8080
```

## Integration with NCO Dashboard

The NCO CLI works seamlessly with the NCO Dashboard:

1. **Start daemons via CLI:**
   ```bash
   nco start all
   ```

2. **Send tasks via CLI:**
   ```bash
   nco send gemini "task description"
   ```

3. **Monitor in Dashboard:**
   - Open browser to `http://localhost:6260` (dev) or `http://localhost:6200` (prod)
   - View task progress, results, and logs

## Uninstallation

To remove NCO CLI:

```bash
# Remove the command
sudo rm /usr/local/bin/nco

# Restore backup if needed
sudo mv /usr/local/bin/nco.backup.* /usr/local/bin/nco
```

## Files and Locations

### Installation Files

- **NCO CLI Script:** `/mnt/d/NCO-Dashboard/.nco-workspace/migration/scripts/nco-cli.sh`
- **Installation Script:** `/mnt/d/NCO-Dashboard/.nco-workspace/migration/scripts/install-nco-cli.sh`
- **Installed Command:** `/usr/local/bin/nco`

### Log Files

- **Daemon Console Logs:** `/tmp/ai-daemon-<ai>-console.log`
- **Daemon Startup Logs:** `/tmp/ai-daemon-<ai>-startup.log`
- **Supervisor Log:** `/tmp/daemon-supervisor.log`

### PID Files

- **Global Daemons:** `/tmp/ai-daemon-<ai>.pid`
- **Workspace Daemons:** `/tmp/ai-daemon-<ai>-<workspace_id>.pid`

## Support and Contributing

### Getting Help

1. **View built-in help:**
   ```bash
   nco help
   ```

2. **Check system health:**
   ```bash
   nco health
   ```

3. **Review logs:**
   ```bash
   nco logs <ai>
   ```

### Reporting Issues

When reporting issues, include:
1. NCO CLI version: `nco help | head -2`
2. System status: `nco status`
3. Health check: `nco health`
4. Relevant logs: `nco logs <ai>`

## License

Part of the Neural CLI Orchestrator (NCO) project.

## Changelog

### Version 1.0 (2025-11-27)
- Initial release
- Commands: start, stop, restart, status, send, broadcast, logs, health, help
- Support for 6 AI agents
- Workspace-aware operations
- Colored output
- Comprehensive error handling
