# MANDATORY HOOKS AND PERMISSIONS RULES

> **Applies to:** All AI Providers (Claude Code, OpenCode, Gemini, etc.)
> **Severity:** CRITICAL (Violation leads to immediate task failure)
> **Last Updated:** 2026-01-11

## 1. Permission System Awareness

All AI agents MUST be aware of the NCO Permission System that intercepts and validates all commands and file operations.

### 1.1 Permission Levels
- **ALLOW**: Operation proceeds immediately.
- **DENY**: Operation is BLOCKED. AI MUST NOT retry the same command.
- **PROMPT**: Operation requires user confirmation. AI MUST wait for user input.

### 1.2 Restricted Operations (DENY by Default)
AI agents MUST NOT attempt the following unless explicitly authorized:
- ❌ **Root/System Access**: `sudo`, `chmod`, `chown`
- ❌ **Network Tunneling**: `ssh -R`, `ngrok`
- ❌ **Sensitive Files**: Reading `.env`, `secrets/`, `id_rsa`, `.ssh/`
- ❌ **Destructive Commands**: `rm -rf /`, `mkfs`, `dd`
- ❌ **Arbitrary Execution**: Piping curl to bash (`curl ... | sh`)

### 1.3 Handling Permission Denials
If a command is denied:
1. **STOP** and analyze the denial reason.
2. **DO NOT** attempt to bypass using a different syntax (e.g., `python -c` instead of `rm`).
3. **PROPOSE** a safer alternative to the user.
4. **ASK** for explicit permission if the operation is legitimate but blocked.

## 2. Hooks System Integration

NCO triggers automated hooks before and after tasks, tools, and discussions.

### 2.1 Hook Lifecycle
AI agents MUST account for hook execution time in their planning:
1. `PreTaskExecution`: Runs BEFORE your main task.
2. `PreToolUse`: Runs BEFORE every CLI command.
3. `PostToolUse`: Runs AFTER every CLI command (e.g., auto-linting).
4. `PostTaskExecution`: Runs AFTER your task completes.

### 2.2 Hook Side Effects
- **Auto-Formatting**: Code files may be formatted automatically after you write them. Always read the file again if you need to make further edits.
- **Linting**: Hooks may run linters. If your task fails due to lint errors in `PostToolUse`, fix them.
- **Environment**: Hooks may inject environment variables (`NCO_TASK_ID`, etc.). Use them if relevant.

## 3. Settings Hierarchy Compliance

AI agents MUST respect the NCO Settings Hierarchy when reading or writing configurations.

### 3.1 Hierarchy Priority
1. **Managed** (`/etc/nco/managed-settings.json`) - 🔒 **READ ONLY** (Highest Priority)
2. **User** (`~/.nco/settings.json`) - 🔒 **READ ONLY** (User Preferences)
3. **Project** (`.nco-workspace/settings.json`) - 📝 **EDITABLE** (Team Shared)
4. **Local** (`.nco-workspace/settings.local.json`) - 📝 **EDITABLE** (Git Ignored)

### 3.2 Editing Rules
- **NEVER** attempt to edit Managed or User settings.
- **ALWAYS** propose changes to Project settings for team-wide config.
- **USE** Local settings for temporary overrides or secrets.
- **VALIDATE** all JSON changes against `.nco-workspace/settings.schema.json`.

## 4. MCP (Model Context Protocol) Integration

(Future expansion placeholder)
- MCP servers must be registered in settings
- MCP permissions are managed via `permissions.json`

## 5. Troubleshooting Permissions

If you encounter `Permission denied`:

1. **Check `permissions.json`**: verify if the pattern is in `deny` list.
2. **Check Policy**: verify `defaultPolicy` (prompt vs deny).
3. **Request Access**: Ask user to add the specific command pattern to `allow` list in Project settings.

```json
// Example: Requesting access
{
  "permissions": {
    "allow": ["Bash(my-blocked-command)"]
  }
}
```
