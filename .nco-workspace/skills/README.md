# NCO Skills Directory

This directory contains all NCO skills in a unified, centralized location.

## Directory Structure

```
.nco-workspace/skills/
├── installed/         # All installed skills (primary location)
├── templates/         # Skill templates for creating new skills
└── registry.json      # Central skill registry with metadata
```

## Quick Start

### Viewing Installed Skills

```bash
# List all installed skills
ls .nco-workspace/skills/installed/

# View registry
cat .nco-workspace/skills/registry.json

# API endpoint (when dev server is running)
curl http://localhost:6260/api/skills
```

### Installing a Skill

**From GitHub:**
```bash
cd .nco-workspace/skills/installed/
git clone https://github.com/user/skill-name
```

**From npm:**
```bash
cd .nco-workspace/skills/installed/
npm install skill-package-name
# Or manually create directory and add skill files
```

**After installation, the registry will auto-update on next dev server start.**

### Creating a New Skill

1. Create a directory in `installed/`:
   ```bash
   mkdir .nco-workspace/skills/installed/my-skill
   ```

2. Create a `SKILL.md` file:
   ```bash
   cd .nco-workspace/skills/installed/my-skill
   cat > SKILL.md << 'EOF'
   # My Skill

   Description of what this skill does.

   Category: general

   ## Usage

   skill my-skill

   ## Features

   - Feature 1
   - Feature 2
   EOF
   ```

3. The skill will be automatically detected and added to the registry on next server restart.

### Skill Format

Each skill directory should contain:

- `SKILL.md` - Primary documentation (required)
- `README.md` - Alternative documentation (optional)
- `package.json` - Package metadata (optional)
- Additional files as needed

Example `SKILL.md` structure:
```markdown
# Skill Name

Brief description of the skill.

Category: general|testing|documentation|development|automation|productivity|ai

## Usage

skill skill-name [arguments]

## Description

Detailed description of what this skill does.

## Examples

skill skill-name --example
```

## Registry Format

The `registry.json` file tracks all installed skills:

```json
{
  "version": "1.0",
  "skills": [
    {
      "id": "skill-name",
      "name": "Skill Name",
      "path": "installed/skill-name",
      "enabled": true,
      "installedAt": "2025-12-13T00:00:00.000Z",
      "source": "local|npm|github|marketplace",
      "version": "1.0.0",
      "metadata": {}
    }
  ]
}
```

### Registry Fields

- `id` - Unique identifier (directory name)
- `name` - Display name
- `path` - Relative path from skills directory
- `enabled` - Whether skill is active
- `installedAt` - Installation timestamp
- `source` - Installation source
- `version` - Skill version (if available)
- `metadata` - Additional custom data

## API Endpoints

When the dev server is running (`npm run dev`):

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/skills` | GET | List all installed skills |
| `/api/skills/search/realtime?q=QUERY` | GET | Search skills by query |
| `/api/skills/:name/content` | GET | Get skill content (SKILL.md) |
| `/api/skills/download-stats` | GET | Get download statistics |
| `/api/skills/marketplace/download` | POST | Install skill from marketplace |
| `/api/skills/marketplace/sync-github` | POST | Sync skills from filesystem |
| `/api/skills/marketplace/stream` | GET | SSE streaming search |

## Backward Compatibility

The old `.nco-skills/` directory is now a symlink to `.nco-workspace/skills/installed/` for backward compatibility. You can still access skills via the old path, but the unified location is the primary source.

```bash
# Both paths work
ls .nco-skills/
ls .nco-workspace/skills/installed/

# Verify symlink
ls -l .nco-skills
# Output: .nco-skills -> .nco-workspace/skills/installed
```

## Categories

Skills are organized by category:

- **general** - General purpose skills
- **testing** - Testing and QA skills
- **documentation** - Documentation generation
- **development** - Development tools and utilities
- **automation** - Automation and workflow skills
- **productivity** - Productivity enhancement
- **ai** - AI and ML related skills

Specify category in `SKILL.md`:
```markdown
Category: testing
```

## Best Practices

1. **One skill per directory** - Keep skills isolated
2. **Use SKILL.md** - Primary documentation file for skills
3. **Semantic naming** - Use kebab-case for skill IDs (e.g., `my-skill-name`)
4. **Version tracking** - Add `package.json` for versioned skills
5. **Clear descriptions** - Write clear, concise skill descriptions
6. **Examples** - Include usage examples in SKILL.md
7. **Dependencies** - Document any external dependencies

## Troubleshooting

### Skill not showing up

1. Check directory name doesn't start with `.`
2. Verify `SKILL.md` or `README.md` exists
3. Restart dev server to refresh registry
4. Check console for parsing errors

### Duplicate skills

The system automatically deduplicates skills by name. If you see duplicates:

1. Check for skills in `.nco-workspace/plugins/` (separate namespace)
2. Verify no hard-coded skill directories exist
3. Check symlinks are not being scanned twice

### Registry out of sync

The registry auto-updates on server start. To manually rebuild:

```bash
# Delete registry
rm .nco-workspace/skills/registry.json

# Restart dev server
npm run dev
```

## Development

The skills system is implemented in:

- `vite-skills-plugin.ts` - Main plugin with scanning and API logic
- `vite-orchestrator-plugin.ts` - AI Orchestrator integration
- `src/pages/unified/tabs/BrowseTab.tsx` - UI for browsing skills

## Migration Notes

Skills were migrated from 3 locations to this unified directory on 2025-12-13:

- ✅ `.nco-skills/` - 71 skills migrated, now symlink
- ✅ `.claude-skills/` - Never existed
- ✅ `.nco-workspace/plugins/` - 4 plugin-specific skills (separate use case)

See `.nco-workspace/docs/P2-2-skill-consolidation.md` for full migration details.

---

**For more information, see:**
- `/nco-skills` slash command - List and manage skills
- `CLAUDE.md` - Project documentation
- API documentation at `http://localhost:6260` when dev server is running
