# CLAUDE.md - NCO Dashboard Workflow Rules

This file provides guidance to Claude Code (and all AI agents) when working with NCO Dashboard.

**CRITICAL:** This project uses **centralized file management** and **plugin-first architecture**.

---

## 🚨 MANDATORY READING

**BEFORE creating ANY file, you MUST:**

1. Read `.nco-rules/WORKFLOW-RULES.md` (complete rules document)
2. Check appropriate registry in `.nco-workspace/[category]/registry.json`
3. Follow file naming conventions
4. Use correct `.nco-workspace/` subdirectory

---

## ✅ Kanban Usage Rules (All AIs)

Follow the Kanban execution and grouping rules:
- Rules: `.nco-rules/KANBAN-BOARD-RULES.md`
- Guide: `docs/kanban-usage.md`

Checklist:
- [ ] statuses: `pending`, `in_progress`, `blocked`, `completed` (`done` is deprecated)
- [ ] fix errors before retry; avoid infinite retries
- [ ] `Run All` is sequential; `Run Parallel` only for parallelizable tasks
- [ ] group by `workspace` + `sessionId/sessionName`

---

## ✅ Plan Usage Rules (All AIs)

Follow plan creation and sync rules:
- Rules: `.nco-rules/PLAN-BOARD-RULES.md`
- Guide: `docs/plan-usage.md`

Checklist:
- [ ] create a plan before execution
- [ ] record AI distribution and collaboration mode
- [ ] link tasks and keep status synced
- [ ] keep plan fields detailed (spec/skills/aiPlan/artifacts/taskPlan)

---

## 🚨 CRITICAL: Collaboration Session Rules

> **규칙 문서**: `.nco-rules/MANDATORY-COLLABORATION-SESSION-RULES.md`

**협업 세션을 생성하면 반드시 완료 처리해야 합니다.**

### 필수 요구사항

```bash
# 1. 협업 시작 시 - 세션 생성
POST /api/collaboration/sessions
{ "title": "작업명", "participants": ["ai-1", "ai-2"] }

# 2. 작업 완료 시 - 세션 완료 (MANDATORY)
POST /api/collaboration/sessions/{session_id}/complete
```

### 절대 금지 사항

| 위반 행위 | 결과 |
|----------|------|
| 세션을 `active` 상태로 방치 | ❌ 규칙 위반 |
| 완료 처리 없이 작업 종료 | ❌ 규칙 위반 |
| 이전 세션 미완료 시 새 세션 생성 | ❌ 규칙 위반 |

**⚠️ 모든 AI는 이 규칙을 반드시 준수해야 합니다.**

---

## 📁 Quick Reference: Where to Put Files

| File Type | Location | Example |
|-----------|----------|---------|
| Documentation | `.nco-workspace/docs/[category]/` | `.nco-workspace/docs/architecture/plugin-system-20251126.md` |
| Tasks (JSON) | `.nco-workspace/tasks/[status]/` | `.nco-workspace/tasks/active/task-001-feature.json` |
| Plugins | `.nco-workspace/plugins/[name]/` | `.nco-workspace/plugins/auth/plugin.json` |
| Components | `.nco-workspace/components/[name]/` | `.nco-workspace/components/chart/index.tsx` |
| Reports | `.nco-workspace/reports/[type]/` | `.nco-workspace/reports/performance/report-20251126.json` |

---

## ⛔ ABSOLUTE PROHIBITIONS

### DO NOT MODIFY These Files:

```
src/core/fixed/
├── App.tsx              # ❌ IMMUTABLE
├── main.tsx             # ❌ IMMUTABLE
└── plugin-loader.ts     # ❌ IMMUTABLE
```

**If you need to modify core functionality:**
- ✅ Create a plugin in `.nco-workspace/plugins/`
- ✅ Register in `.nco-workspace/plugins/registry.json`
- ❌ DO NOT edit src/core/fixed/ files

---

## ✅ SAFE TO MODIFY

```
src/core/extensible/
├── hooks/               # ✅ Add new hooks here
├── utils/               # ✅ Add utilities here
└── types/               # ✅ Add types here
```

---

## 🔌 Adding New Features (Plugin-First)

### Step-by-Step Process:

**1. Create Plugin Directory:**
```bash
.nco-workspace/plugins/[feature-name]/
```

**2. Create plugin.json:**
```json
{
  "name": "[feature-name]",
  "version": "1.0.0",
  "description": "...",
  "author": "claude",
  "entry": "index.ts",
  "enabled": true,
  "createdAt": "2025-11-26T13:00:00Z",
  "updatedAt": "2025-11-26T13:00:00Z"
}
```

**3. Implement index.ts:**
```typescript
export default {
  name: '[feature-name]',
  init: () => {
    console.log('[feature-name] initialized');
  },
  components: {},
  hooks: {},
};
```

**4. Register in `.nco-workspace/plugins/registry.json`:**
```json
{
  "plugins": [
    {
      "name": "[feature-name]",
      "path": ".nco-workspace/plugins/[feature-name]",
      "version": "1.0.0",
      "enabled": true,
      "author": "claude"
    }
  ]
}
```

**5. Document in `.nco-workspace/docs/architecture/`:**
```
.nco-workspace/docs/architecture/[feature-name]-plugin-20251126.md
```

---

## 📝 File Naming Conventions

### Documentation Files:
```
[name]-[type]-YYYYMMDD.md

Examples:
✅ plugin-system-architecture-20251126.md
✅ nco-client-api-spec-v2.0.0.md
❌ my-doc.md (no date/version)
```

### Task Files:
```
task-[ID]-[description].json

Examples:
✅ task-001-implement-auth.json
✅ task-002-add-charts-completed-20251126.json
❌ todo.json (not descriptive)
```

### Plugin/Component Directories:
```
[feature-name]/   (kebab-case)

Examples:
✅ user-authentication/
✅ custom-chart/
❌ UserAuthentication/ (not kebab-case)
```

---

## 🔍 Decision Tree: Where Should This Code Go?

```
Is it modifying core App/main/plugin-loader?
├─ YES → ❌ STOP! Create plugin instead
└─ NO → Is it a new feature?
   ├─ YES → Create plugin in .nco-workspace/plugins/
   └─ NO → Is it a shared utility/hook/type?
      ├─ YES → Add to src/core/extensible/
      └─ NO → Is it a custom UI component?
         ├─ YES → Create component in .nco-workspace/components/
         └─ NO → Document in .nco-workspace/docs/
```

---

## 📋 Pre-Work Checklist

**Before creating any file:**

```
☐ Read .nco-rules/WORKFLOW-RULES.md
☐ Identify correct .nco-workspace/ subdirectory
☐ Follow naming convention
☐ Check if registry needs updating
☐ Avoid modifying src/core/fixed/
☐ Use plugin system for new features
```

---

## 🚫 Common Mistakes

❌ **WRONG:**
```bash
# Creating files in random locations
/tmp/report.md
docs/feature-spec.md
src/NewComponent.tsx

# Modifying immutable core
src/core/fixed/App.tsx

# Ignoring naming conventions
plugin.ts
my-docs.md
```

✅ **CORRECT:**
```bash
# Proper centralized locations
.nco-workspace/docs/architecture/feature-spec-20251126.md
.nco-workspace/plugins/new-feature/index.ts
.nco-workspace/components/custom-widget/index.tsx

# Following naming conventions
.nco-workspace/tasks/active/task-001-implement-widget.json
.nco-workspace/reports/performance/performance-20251126-140530.json
```

---

## 📚 Full Documentation

**For complete rules, see:**
- `.nco-rules/WORKFLOW-RULES.md` - Complete workflow rules
- `.nco-rules/FILE-NAMING-RULES.md` - Naming conventions
- `.nco-rules/PLUGIN-REGISTRATION-RULES.md` - Plugin creation
- `.nco-rules/CORE-IMMUTABILITY-RULES.md` - Core protection

---

## 🤖 AI Agent Compliance

**This file is mandatory for:**
- Claude Code
- Gemini
- Codex
- Copilot
- Cursor Agent
- Any future AI agents

**Violation of these rules will result in:**
- Code review failures
- Build errors
- Manual refactoring required

---

**Last Updated:** 2025-11-26
**Version:** 1.0.0
**Status:** ENFORCED
