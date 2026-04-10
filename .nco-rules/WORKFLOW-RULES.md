# NCO Dashboard - Workflow Management Rules v1.0

**ABSOLUTE RULES FOR ALL AI AGENTS**

This document defines **mandatory file management rules** that ALL AI agents (Claude, Gemini, Codex, Copilot, Cursor Agent) MUST follow when working on the NCO Dashboard project.

**Priority:** P0 - CRITICAL
**Last Updated:** 2025-11-26
**Status:** ENFORCED

---

## 🎯 Core Principles

### 1. Centralized File Management
**RULE:** All generated files MUST be stored in designated centralized locations.

**WHY:** Prevents file sprawl, ensures all AIs can find files, enables workflow automation.

### 2. Core Code Immutability
**RULE:** Core framework files (`src/core/fixed/`) are IMMUTABLE. New features MUST use plugin/component system.

**WHY:** Prevents breaking changes, enables hot-reload plugins, maintains system stability.

### 3. Plugin-First Architecture
**RULE:** New features MUST be implemented as plugins in `.nco-workspace/plugins/` or components in `.nco-workspace/components/`.

**WHY:** Allows feature addition without touching core code, enables/disables features easily.

---

## 📁 Centralized Directory Structure

```
B:\2025-work\NCO-Dashboard\
├── .nco-rules/                      # ⚠️ RULE DEFINITIONS (AI MUST READ)
│   ├── WORKFLOW-RULES.md            # This file (main rules)
│   ├── FILE-NAMING-RULES.md         # File naming conventions
│   ├── PLUGIN-REGISTRATION-RULES.md # Plugin registration process
│   └── CORE-IMMUTABILITY-RULES.md   # Core code protection rules
│
├── .nco-workspace/                  # ⚠️ CENTRALIZED WORKSPACE (ALL GENERATED FILES)
│   ├── docs/                        # 📄 Documentation files
│   │   ├── architecture/            # Architecture docs
│   │   ├── api/                     # API documentation
│   │   ├── user-guides/             # User guides
│   │   └── reports/                 # Analysis reports
│   │
│   ├── tasks/                       # 📋 Task tracking files
│   │   ├── active/                  # Active tasks (JSON format)
│   │   ├── completed/               # Completed tasks archive
│   │   └── backlog/                 # Future tasks
│   │
│   ├── plugins/                     # 🔌 Feature plugins (extensible)
│   │   ├── [plugin-name]/
│   │   │   ├── plugin.json          # Plugin metadata
│   │   │   ├── index.ts             # Plugin entry point
│   │   │   ├── components/          # Plugin-specific components
│   │   │   └── README.md            # Plugin documentation
│   │   └── registry.json            # Plugin registry (auto-generated)
│   │
│   ├── components/                  # 🎨 UI components (extensible)
│   │   ├── [component-name]/
│   │   │   ├── index.tsx            # Component code
│   │   │   ├── styles.css           # Component styles
│   │   │   └── README.md            # Component docs
│   │   └── registry.json            # Component registry
│   │
│   └── reports/                     # 📊 Generated reports
│       ├── performance/             # Performance reports
│       ├── errors/                  # Error reports
│       └── usage/                   # Usage analytics
│
├── src/                             # 💻 SOURCE CODE
│   ├── core/                        # ⚠️ CORE SYSTEM (PROTECTED)
│   │   ├── fixed/                   # ❌ IMMUTABLE - Do NOT modify
│   │   │   ├── App.tsx              # Main app component
│   │   │   ├── main.tsx             # Entry point
│   │   │   └── plugin-loader.ts    # Plugin loading system
│   │   │
│   │   └── extensible/              # ✅ EXTENSIBLE - Safe to modify
│   │       ├── hooks/               # Shared hooks
│   │       ├── utils/               # Shared utilities
│   │       └── types/               # Shared types
│   │
│   ├── components/                  # 🎨 BASE COMPONENTS (from src, not workspace)
│   │   └── NCOIntegratedChat.tsx   # NCO chat component
│   │
│   ├── hooks/                       # 🪝 HOOKS
│   │   └── useNCOTask.ts           # NCO task hook
│   │
│   └── lib/                         # 📚 LIBRARIES
│       ├── nco-client.ts           # NCO HTTP client
│       └── nco-websocket.ts        # NCO WebSocket client
│
└── public/                          # 📦 Static assets
```

---

## 📜 ABSOLUTE FILE RULES

### RULE 1: Documentation Files
**LOCATION:** `.nco-workspace/docs/`

**NAMING CONVENTION:**
```
.nco-workspace/docs/
├── architecture/
│   └── [feature-name]-architecture-YYYYMMDD.md
├── api/
│   └── [api-name]-api-spec-v[X.Y.Z].md
└── user-guides/
    └── [guide-name]-guide-YYYYMMDD.md
```

**EXAMPLES:**
```
✅ .nco-workspace/docs/architecture/plugin-system-architecture-20251126.md
✅ .nco-workspace/docs/api/nco-client-api-spec-v2.0.0.md
✅ .nco-workspace/docs/user-guides/dashboard-setup-guide-20251126.md

❌ /tmp/some-doc.md                 # WRONG - temp location
❌ docs/random-file.md               # WRONG - not in .nco-workspace
❌ plugin-architecture.md            # WRONG - no date/version
```

**AI INSTRUCTIONS:**
```
WHEN creating documentation:
1. ALWAYS use .nco-workspace/docs/ directory
2. CHOOSE appropriate subdirectory (architecture/api/user-guides)
3. INCLUDE date (YYYYMMDD) OR version (vX.Y.Z) in filename
4. UPDATE docs/registry.json with new file metadata
```

---

### RULE 2: Task Files
**LOCATION:** `.nco-workspace/tasks/`

**FORMAT:** JSON only (for machine readability)

**NAMING CONVENTION:**
```
.nco-workspace/tasks/
├── active/
│   └── task-[ID]-[short-description].json
├── completed/
│   └── task-[ID]-[short-description]-completed-YYYYMMDD.json
└── backlog/
    └── task-[ID]-[short-description]-backlog.json
```

**TASK JSON SCHEMA:**
```json
{
  "id": "task-001",
  "title": "Implement plugin system",
  "description": "Create plugin registration and loading system",
  "status": "active",
  "priority": "P0",
  "assignedTo": "claude",
  "createdAt": "2025-11-26T13:00:00Z",
  "updatedAt": "2025-11-26T14:00:00Z",
  "dependencies": ["task-000"],
  "files": [".nco-workspace/plugins/example-plugin/"],
  "tags": ["core", "plugin-system"]
}
```

**AI INSTRUCTIONS:**
```
WHEN creating tasks:
1. GENERATE unique ID (task-XXX format)
2. CREATE JSON file in .nco-workspace/tasks/active/
3. UPDATE tasks/registry.json
4. MOVE to completed/ when done (add completion date)
```

---

### RULE 3: Plugin Files
**LOCATION:** `.nco-workspace/plugins/[plugin-name]/`

**PLUGIN STRUCTURE:**
```
.nco-workspace/plugins/[plugin-name]/
├── plugin.json          # Metadata (REQUIRED)
├── index.ts             # Entry point (REQUIRED)
├── components/          # Plugin components (optional)
├── hooks/               # Plugin hooks (optional)
├── utils/               # Plugin utilities (optional)
└── README.md            # Plugin documentation (REQUIRED)
```

**plugin.json SCHEMA:**
```json
{
  "name": "example-plugin",
  "version": "1.0.0",
  "description": "Example plugin for demonstration",
  "author": "claude",
  "entry": "index.ts",
  "dependencies": [],
  "tags": ["example", "demo"],
  "enabled": true,
  "createdAt": "2025-11-26T13:00:00Z",
  "updatedAt": "2025-11-26T14:00:00Z"
}
```

**AI INSTRUCTIONS:**
```
WHEN creating plugins:
1. CREATE directory in .nco-workspace/plugins/[plugin-name]/
2. GENERATE plugin.json with ALL required fields
3. IMPLEMENT index.ts as entry point
4. REGISTER plugin in plugins/registry.json
5. NEVER modify src/core/fixed/ files
```

---

### RULE 4: Component Files
**LOCATION:** `.nco-workspace/components/[component-name]/`

**COMPONENT STRUCTURE:**
```
.nco-workspace/components/[component-name]/
├── index.tsx            # Component code (REQUIRED)
├── types.ts             # Component types (optional)
├── styles.css           # Component styles (optional)
├── README.md            # Component docs (REQUIRED)
└── tests/               # Component tests (optional)
```

**AI INSTRUCTIONS:**
```
WHEN creating components:
1. CREATE directory in .nco-workspace/components/[component-name]/
2. IMPLEMENT index.tsx with proper TypeScript types
3. REGISTER component in components/registry.json
4. NEVER modify src/components/ (base components)
```

---

### RULE 5: Report Files
**LOCATION:** `.nco-workspace/reports/[category]/`

**NAMING CONVENTION:**
```
.nco-workspace/reports/
├── performance/
│   └── performance-report-YYYYMMDD-HHMMSS.json
├── errors/
│   └── error-report-[error-id]-YYYYMMDD.json
└── usage/
    └── usage-analytics-YYYYMMDD.json
```

**AI INSTRUCTIONS:**
```
WHEN generating reports:
1. USE JSON format for machine readability
2. INCLUDE timestamp in filename
3. CATEGORIZE by type (performance/errors/usage)
4. UPDATE reports/registry.json
```

---

## 🚫 CORE CODE IMMUTABILITY RULES

### IMMUTABLE FILES (❌ DO NOT MODIFY)

```
src/core/fixed/
├── App.tsx              # ❌ IMMUTABLE - Main app component
├── main.tsx             # ❌ IMMUTABLE - Entry point
└── plugin-loader.ts     # ❌ IMMUTABLE - Plugin loading system
```

**ABSOLUTE RULE:**
```
IF you need to modify core functionality:
  DO NOT edit files in src/core/fixed/
  INSTEAD:
    1. Create plugin in .nco-workspace/plugins/
    2. Register plugin in plugins/registry.json
    3. Plugin will be loaded automatically
```

**EXCEPTION PROCESS:**
```
IF core file MUST be modified (rare):
  1. CREATE backup: src/core/fixed/[file].backup
  2. DOCUMENT change in .nco-workspace/docs/architecture/core-changes-YYYYMMDD.md
  3. CREATE task in .nco-workspace/tasks/active/
  4. GET user approval before proceeding
```

---

### EXTENSIBLE FILES (✅ SAFE TO MODIFY)

```
src/core/extensible/
├── hooks/               # ✅ SAFE - Add new hooks
├── utils/               # ✅ SAFE - Add new utilities
└── types/               # ✅ SAFE - Add new types
```

**RULE:**
```
WHEN adding shared functionality:
  1. ADD to src/core/extensible/[category]/
  2. DOCUMENT in .nco-workspace/docs/api/
  3. UPDATE corresponding registry
```

---

## 🔌 Plugin Registration Process

### STEP-BY-STEP PROCESS

**1. Create Plugin Directory:**
```bash
.nco-workspace/plugins/[plugin-name]/
```

**2. Create plugin.json:**
```json
{
  "name": "[plugin-name]",
  "version": "1.0.0",
  "description": "...",
  "author": "[ai-name]",
  "entry": "index.ts",
  "enabled": true
}
```

**3. Implement index.ts:**
```typescript
export default {
  name: '[plugin-name]',
  init: () => {
    console.log('[plugin-name] initialized');
  },
  components: {},
  hooks: {},
};
```

**4. Register in plugins/registry.json:**
```json
{
  "plugins": [
    {
      "name": "[plugin-name]",
      "path": ".nco-workspace/plugins/[plugin-name]",
      "enabled": true,
      "loadedAt": "2025-11-26T13:00:00Z"
    }
  ]
}
```

**5. Documentation:**
```markdown
# Plugin: [plugin-name]

## Description
...

## Usage
...

## API
...
```

---

## 📝 File Naming Conventions

### General Rules

1. **Use kebab-case:** `my-feature-name.tsx` (NOT `MyFeatureName.tsx`)
2. **Include dates for docs:** `feature-spec-20251126.md`
3. **Include versions for APIs:** `api-spec-v2.0.0.md`
4. **Use descriptive names:** `user-authentication-plugin.ts` (NOT `auth.ts`)

### Category-Specific Rules

| Category | Pattern | Example |
|----------|---------|---------|
| Documentation | `[name]-[type]-YYYYMMDD.md` | `plugin-system-architecture-20251126.md` |
| Tasks | `task-[ID]-[name].json` | `task-001-implement-auth.json` |
| Plugins | `[plugin-name]/` | `user-authentication/` |
| Components | `[component-name]/` | `custom-chart/` |
| Reports | `[type]-report-YYYYMMDD.json` | `performance-report-20251126.json` |

---

## 🤖 AI Agent Instructions

### BEFORE Creating ANY File

**CHECKLIST:**
```
☐ 1. Check .nco-rules/WORKFLOW-RULES.md for correct location
☐ 2. Determine file category (docs/tasks/plugins/components/reports)
☐ 3. Follow naming convention for that category
☐ 4. Create file in designated .nco-workspace/ subdirectory
☐ 5. Update corresponding registry.json
☐ 6. Document in README if creating plugin/component
```

### WHEN Modifying Code

**DECISION TREE:**
```
Is the file in src/core/fixed/?
├─ YES → ❌ STOP! Create plugin instead
└─ NO → Is it in src/core/extensible/?
   ├─ YES → ✅ Safe to modify
   └─ NO → Check if it's a base component
      ├─ YES → ❌ STOP! Create custom component in .nco-workspace/
      └─ NO → ✅ Proceed with caution
```

### WHEN Adding New Feature

**MANDATORY PROCESS:**
```
1. CREATE plugin directory: .nco-workspace/plugins/[feature-name]/
2. IMPLEMENT plugin.json + index.ts
3. REGISTER in plugins/registry.json
4. DOCUMENT in .nco-workspace/docs/architecture/
5. CREATE task in .nco-workspace/tasks/active/
6. TEST plugin loading
7. MARK task as completed
```

---

## 🔒 Registry System

### plugins/registry.json

**LOCATION:** `.nco-workspace/plugins/registry.json`

**SCHEMA:**
```json
{
  "version": "1.0.0",
  "lastUpdated": "2025-11-26T13:00:00Z",
  "plugins": [
    {
      "name": "example-plugin",
      "path": ".nco-workspace/plugins/example-plugin",
      "version": "1.0.0",
      "enabled": true,
      "loadedAt": "2025-11-26T13:00:00Z",
      "author": "claude"
    }
  ]
}
```

**AI MUST:**
- Read registry before creating new plugin
- Update registry when adding plugin
- Validate plugin name uniqueness

### components/registry.json

**LOCATION:** `.nco-workspace/components/registry.json`

**SCHEMA:**
```json
{
  "version": "1.0.0",
  "lastUpdated": "2025-11-26T13:00:00Z",
  "components": [
    {
      "name": "custom-chart",
      "path": ".nco-workspace/components/custom-chart",
      "version": "1.0.0",
      "author": "gemini"
    }
  ]
}
```

---

## ⚠️ VIOLATION HANDLING

### Automatic Detection

**File created in wrong location:**
```bash
ERROR: File created outside .nco-workspace/
File: /tmp/some-doc.md
Expected: .nco-workspace/docs/[category]/some-doc-YYYYMMDD.md
Action: Move file to correct location or delete
```

### AI Self-Correction

**WHEN you realize you violated a rule:**
```
1. STOP immediately
2. READ .nco-rules/WORKFLOW-RULES.md
3. MOVE/RENAME file to correct location
4. UPDATE registries if needed
5. DOCUMENT correction in .nco-workspace/reports/errors/
```

---

## 📚 Quick Reference

### File Location Cheat Sheet

| I want to create... | Location | Registry |
|---------------------|----------|----------|
| Documentation | `.nco-workspace/docs/[category]/` | `docs/registry.json` |
| Task | `.nco-workspace/tasks/[status]/` | `tasks/registry.json` |
| Plugin | `.nco-workspace/plugins/[name]/` | `plugins/registry.json` |
| Component | `.nco-workspace/components/[name]/` | `components/registry.json` |
| Report | `.nco-workspace/reports/[type]/` | `reports/registry.json` |
| Shared Hook | `src/core/extensible/hooks/` | N/A |
| Shared Util | `src/core/extensible/utils/` | N/A |

### Common Mistakes to Avoid

❌ **WRONG:**
```
/tmp/analysis-report.md                    # Temp location
docs/new-feature.md                         # Not in .nco-workspace
src/core/fixed/App.tsx                      # Modifying immutable core
src/components/MyNewComponent.tsx           # Not using plugin system
random-file.md                              # No naming convention
```

✅ **CORRECT:**
```
.nco-workspace/docs/architecture/analysis-report-20251126.md
.nco-workspace/docs/user-guides/new-feature-guide-20251126.md
.nco-workspace/plugins/new-feature/index.ts
.nco-workspace/components/my-new-component/index.tsx
.nco-workspace/tasks/active/task-001-implement-feature.json
```

---

## 🎓 Training Examples

### Example 1: Adding Authentication Feature

**WRONG APPROACH:**
```typescript
// ❌ Editing src/core/fixed/App.tsx
import Auth from './auth';

function App() {
  return <Auth><Dashboard /></Auth>;
}
```

**CORRECT APPROACH:**
```bash
# 1. Create plugin
.nco-workspace/plugins/authentication/
├── plugin.json
├── index.ts
├── components/
│   └── AuthProvider.tsx
└── README.md

# 2. Register plugin
.nco-workspace/plugins/registry.json

# 3. Plugin loads automatically via plugin-loader.ts
```

### Example 2: Creating Analysis Report

**WRONG APPROACH:**
```bash
# ❌ Creating in temp location
/tmp/performance-analysis.md
```

**CORRECT APPROACH:**
```bash
# ✅ Proper location + naming
.nco-workspace/reports/performance/performance-analysis-20251126-140530.json

# ✅ Update registry
.nco-workspace/reports/registry.json
```

---

## 📖 Related Rules Documents

- `.nco-rules/FILE-NAMING-RULES.md` - Detailed naming conventions
- `.nco-rules/PLUGIN-REGISTRATION-RULES.md` - Plugin creation process
- `.nco-rules/CORE-IMMUTABILITY-RULES.md` - Core code protection
- `.nco-rules/REGISTRY-SCHEMA.md` - Registry format specifications

---

## ✅ Compliance Verification

**Before submitting work, verify:**

```
☐ All files in correct .nco-workspace/ subdirectory
☐ All files follow naming conventions
☐ All registries updated
☐ No modifications to src/core/fixed/
☐ Plugin/component properly documented
☐ Task JSON created for new work
```

---

**END OF WORKFLOW RULES v1.0**

**MANDATORY FOR:** Claude, Gemini, Codex, Copilot, Cursor Agent, all future AI agents

**LAST UPDATED:** 2025-11-26
**NEXT REVIEW:** 2026-01-26 (or when major architectural changes occur)
