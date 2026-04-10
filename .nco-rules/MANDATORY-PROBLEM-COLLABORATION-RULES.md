# MANDATORY: Problem-Solving Collaboration Rules

## Core Principle

**When problems occur during work, immediately:**
1. Register the issue in the issue log
2. Collaborate with NCO AIs to find solutions
3. Solve the problem together

## Rule Details

### Step 1: Issue Registration (Immediate)

When any problem is encountered:

```bash
# Via Issue Logger API
curl -X POST http://localhost:6260/api/issues \
  -H "Content-Type: application/json" \
  -d '{
    "type": "bug",
    "severity": "P1",
    "title": "Problem Title",
    "description": "Detailed description",
    "context": {
      "file": "affected-file.ts",
      "line": 123,
      "error": "Error message"
    }
  }'

# Or via file
echo '{"type":"bug","title":"...","description":"..."}' >> .nco-workspace/issue-log.json
```

### Step 2: NCO AI Collaboration (Required)

Use one of these collaboration modes:

| Mode | Command | Use Case |
|------|---------|----------|
| Discussion | `/nco-discussion` | Complex problems needing debate |
| Parallel | `/nco-parallel` | Get multiple perspectives quickly |
| Consensus | `/nco-consensus` | Need agreement on solution |

Example:
```bash
# Start AI discussion about the problem
/nco-discussion "Problem: [description]. What are possible solutions?"
```

### Step 3: Solution Implementation

After AI collaboration:
1. Implement the agreed solution
2. Test thoroughly
3. Update issue status to resolved
4. Document the fix

## Mandatory Scenarios

| Scenario | Required Action |
|----------|-----------------|
| Bug discovered | Issue log + Discussion |
| Build failure | Issue log + Parallel analysis |
| Test failure | Issue log + Quick fix or Discussion |
| Architecture decision | Consensus mode |
| Performance issue | Parallel profiling + Discussion |

## Violation Handling

- Solo problem-solving without collaboration = Warning
- Unlogged issues = Must register retroactively
- Skipping collaboration for complex issues = Re-work required

## Example Workflow

```
1. Problem detected: "Link conversion not saving to file"
   ↓
2. Register issue:
   - Type: bug
   - Severity: P1
   - File: vite-web-downloader-plugin.ts
   ↓
3. Collaborate:
   /nco-discussion "Bug: Link conversion runs but result not saved.
   Log shows 89 links converted but file still has absolute URLs."
   ↓
4. Implement solution from AI consensus
   ↓
5. Test and verify
   ↓
6. Update issue: resolved
```

---

**This rule is MANDATORY for all CLI AIs working in this workspace.**
