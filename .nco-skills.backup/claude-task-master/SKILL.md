---
name: claude-task-master
description: AI-powered task management system for development workflows
category: productivity
version: 1.0.0
author: Eyal Toledano & Ralph Ecom
license: MIT with Commons Clause
triggers: task management|taskmaster|todo|task list|project management|cursor|windsurf|ai workflow|task tracking
source: github
repository: https://github.com/eyaltoledano/claude-task-master
---

# Claude Task Master Skill

An AI-powered task management system designed for AI-driven development workflows. Works seamlessly with Cursor AI, Windsurf, Claude Code, and other AI coding assistants.

**GitHub**: https://github.com/eyaltoledano/claude-task-master (23,158+ stars)
**Documentation**: https://docs.task-master.dev

## When to Use This Skill

Use this skill when you need to:
- Manage complex development tasks in AI-assisted coding environments
- Break down large projects into manageable subtasks
- Track progress across multiple development workflows
- Coordinate tasks between different AI assistants (Claude, Cursor, Windsurf)
- Implement structured task management in your codebase
- Use MCP (Model Control Protocol) for task automation

## Overview

Taskmaster is a sophisticated task management system specifically designed for AI-driven development. It provides a structured approach to managing development tasks, with native support for AI assistants through MCP integration.

**Key Features**:
- **MCP Integration**: Direct editor integration through Model Control Protocol
- **Multi-AI Support**: Works with Claude, OpenAI, Google Gemini, Perplexity, xAI
- **Rich Task Structure**: Subtasks, dependencies, context, and metadata
- **Research Mode**: AI-powered task research and planning
- **CLI & API**: Both command-line and programmatic access
- **Git Integration**: Task tracking with version control

## Installation Methods

### Method 1: MCP (Model Control Protocol) - Recommended

**For Cursor AI 1.0+** (One-Click):
```
Click: https://cursor.com/install-mcp?name=task-master-ai
```

**For Claude Code**:
```bash
claude mcp add taskmaster-ai -- npx -y task-master-ai
```

**Manual MCP Configuration** (`.mcp.json`):
```json
{
  "taskmaster-ai": {
    "command": "npx",
    "args": ["-y", "task-master-ai"],
    "env": {
      "ANTHROPIC_API_KEY": "your-key-here",
      "OPENAI_API_KEY": "your-key-here",
      "GOOGLE_API_KEY": "your-key-here",
      "PERPLEXITY_API_KEY": "your-key-here"
    }
  }
}
```

### Method 2: NPM Package

```bash
npm install -g task-master-ai
# or
npx task-master-ai
```

### Method 3: Local Installation

```bash
git clone https://github.com/eyaltoledano/claude-task-master.git
cd claude-task-master
npm install
npm run build
```

## Key Guidelines

### 1. Task Structure

Tasks in Taskmaster follow a structured format:

```markdown
## Task: [ID] Task Title

**Status**: pending | in_progress | completed | blocked
**Priority**: low | medium | high | critical
**Assigned**: AI assistant name
**Context**: Background information for the task
**Dependencies**: [task-id-1, task-id-2]

### Description
Detailed task description

### Subtasks
- [ ] Subtask 1
- [ ] Subtask 2
- [x] Completed subtask

### Success Criteria
- Clear completion criteria
- Testable outcomes
```

### 2. AI Model Configuration

**Main Model** (primary task execution):
- Claude 3.7 Sonnet (recommended)
- GPT-4 Turbo
- Gemini Pro
- Command R+

**Research Model** (task analysis):
- Perplexity Sonar
- Claude 3.5 Sonnet
- GPT-4

**Fallback Model** (if main fails):
- Any supported model

### 3. MCP Commands

When using MCP integration:

**Create Task**:
```
create task "Implement user authentication" with priority high
```

**List Tasks**:
```
list all tasks
list pending tasks
list completed tasks
```

**Update Task**:
```
update task AUTH-001 status to in_progress
mark task AUTH-001 as completed
```

**Research Task**:
```
research task AUTH-001
analyze dependencies for task AUTH-001
```

## Examples

### Example 1: Creating a Complex Development Task

**Context**: Starting a new feature implementation

```markdown
## Task: FEAT-001 Implement OAuth Authentication

**Status**: pending
**Priority**: high
**Assigned**: claude
**Context**: Users need to log in via Google OAuth
**Dependencies**: []

### Description
Implement OAuth 2.0 authentication flow with Google as provider.
Include token refresh mechanism and session management.

### Subtasks
- [ ] Set up OAuth credentials in Google Console
- [ ] Install and configure passport.js
- [ ] Create authentication routes
- [ ] Implement token storage (Redis)
- [ ] Add session middleware
- [ ] Create user profile endpoint
- [ ] Write integration tests
- [ ] Update API documentation

### Success Criteria
- Users can log in with Google account
- Tokens refresh automatically before expiry
- Sessions persist across page reloads
- All tests pass
- Security audit shows no vulnerabilities
```

**Usage with AI**:
```
Claude, create this task in Taskmaster and start with the first subtask
```

### Example 2: Task Research and Planning

**Command**:
```bash
task-master-ai research "Build a real-time chat application with WebSockets"
```

**Output**: AI-generated task breakdown with:
- Architecture recommendations
- Technology stack suggestions
- Implementation phases
- Estimated complexity
- Potential challenges
- Resource requirements

### Example 3: Multi-AI Workflow

**Scenario**: Coordinating between different AI assistants

```markdown
## Task: API-001 Design REST API

**Assigned**: cursor
**Status**: completed
---

## Task: API-002 Implement API Endpoints

**Assigned**: claude
**Status**: in_progress
**Dependencies**: [API-001]
---

## Task: API-003 Write API Tests

**Assigned**: copilot
**Status**: pending
**Dependencies**: [API-002]
```

## Best Practices

### Task Management
1. **Break Down Large Tasks**: Split complex tasks into 5-10 subtasks max
2. **Clear Descriptions**: Include enough context for AI to understand without asking
3. **Define Success Criteria**: Make completion conditions explicit and testable
4. **Track Dependencies**: Link related tasks to ensure proper execution order
5. **Use Priorities**: Help AI focus on what matters most

### AI Model Selection
1. **Use Claude 3.7 Sonnet** for complex reasoning and planning
2. **Use Perplexity** for research-heavy tasks requiring current information
3. **Use GPT-4** for creative or writing-focused tasks
4. **Set fallbacks** to prevent workflow interruption

### MCP Integration
1. **Keep .mcp.json in project root** for automatic discovery
2. **Use environment variables** for API keys (never commit them)
3. **Test MCP connection** before starting work sessions
4. **Update configurations** when switching projects

### Workflow Tips
1. **Start each session** by listing pending tasks
2. **Update task status** as you work (helps AI track progress)
3. **Use research mode** for unfamiliar technologies
4. **Review completed tasks** periodically to track velocity

## Common Pitfalls

### Pitfall 1: Overloading Tasks with Too Many Subtasks
**Problem**: Tasks with 20+ subtasks become unmanageable
**Solution**: Break into multiple parent tasks with 5-10 subtasks each

### Pitfall 2: Missing API Keys
**Problem**: MCP fails silently when API keys are missing
**Solution**: Verify all required API keys are set in `.mcp.json` or `.env`

### Pitfall 3: Ignoring Dependencies
**Problem**: Starting tasks before dependencies are complete
**Solution**: Always check dependency status before beginning work

### Pitfall 4: Vague Task Descriptions
**Problem**: AI can't execute tasks without clear context
**Solution**: Include technical details, constraints, and success criteria

## Related Skills

- `async-workflow` - For managing asynchronous operations in tasks
- `api-design` - When tasks involve API development
- `testing` - For test-driven task implementation
- `documentation` - When tasks require documentation updates

## Command Reference

### CLI Commands

```bash
# Task Management
task-master-ai create "Task title"
task-master-ai list [--status pending|completed]
task-master-ai show TASK-ID
task-master-ai update TASK-ID --status in_progress
task-master-ai complete TASK-ID

# Research & Planning
task-master-ai research "Feature description"
task-master-ai analyze TASK-ID
task-master-ai suggest "Problem description"

# Project Management
task-master-ai init [--template basic|fullstack|mobile]
task-master-ai export [--format json|markdown|csv]
task-master-ai stats
```

### MCP Tools

When using MCP integration, these tools are available:

- `create_task` - Create new task
- `list_tasks` - List tasks with filters
- `update_task` - Update task properties
- `complete_task` - Mark task complete
- `research_task` - AI research mode
- `export_tasks` - Export task data

## Configuration

### Environment Variables

```bash
# Required (at least one)
ANTHROPIC_API_KEY=sk-ant-...
OPENAI_API_KEY=sk-...
GOOGLE_API_KEY=...
PERPLEXITY_API_KEY=pplx-...

# Optional
XAI_API_KEY=...
OPENROUTER_API_KEY=...
AZURE_OPENAI_API_KEY=...
MISTRAL_API_KEY=...
GROQ_API_KEY=...

# Model Configuration
TASKMASTER_MAIN_MODEL=claude-3-7-sonnet-20250219
TASKMASTER_RESEARCH_MODEL=perplexity-sonar
TASKMASTER_FALLBACK_MODEL=gpt-4-turbo

# Storage
TASKMASTER_DATA_DIR=~/.taskmaster
TASKMASTER_LOG_LEVEL=info
```

### Project Configuration

`.taskmaster.json` in project root:

```json
{
  "version": "1.0",
  "project": {
    "name": "My Project",
    "type": "fullstack",
    "ai_assistants": ["claude", "cursor", "copilot"]
  },
  "defaults": {
    "priority": "medium",
    "assigned_to": "claude"
  },
  "integrations": {
    "git": true,
    "linear": false,
    "jira": false
  }
}
```

## Resources

### Official Links
- **GitHub**: https://github.com/eyaltoledano/claude-task-master
- **Documentation**: https://docs.task-master.dev
- **Discord**: https://discord.gg/taskmasterai
- **NPM**: https://www.npmjs.com/package/task-master-ai

### Documentation Files
- Configuration Guide: `docs/configuration.md`
- Tutorial: `docs/tutorial.md`
- Command Reference: `docs/command-reference.md`
- Task Structure: `docs/task-structure.md`
- Examples: `docs/examples.md`
- Migration Guide: `docs/migration-guide.md`

### Community
- Twitter: [@eyaltoledano](https://x.com/eyaltoledano), [@RalphEcom](https://x.com/RalphEcom)
- Issues: https://github.com/eyaltoledano/claude-task-master/issues
- Discussions: https://github.com/eyaltoledano/claude-task-master/discussions

## Version History

- **1.0.0** (Current): Initial skill creation from GitHub repository
- Upstream: 23,158+ stars, actively maintained
- Last Updated: 2025-10-23

## License

MIT License with Commons Clause

Copyright (c) 2025 Eyal Toledano & Ralph Ecom

See LICENSE file in repository for full terms.
