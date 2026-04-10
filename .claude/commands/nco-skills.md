---
description: NCO 스킬 목록 및 관리
---

List and manage NCO skills:

```bash
# List all skills

## 사용 예시

```bash
# 그냥 실행 - 설치된 스킬 목록을 표시합니다
/nco-skills
```

> **옵션 없음** - .nco-workspace/skills/에 등록된 모든 스킬의 이름, 버전, 상태를 확인합니다.

curl -s http://localhost:6200/api/skills

# Search skills
curl -s "http://localhost:6200/api/skills/search/realtime?q=QUERY"

# Get skill content
curl -s http://localhost:6200/api/skills/SKILL_NAME/content
```

**Unified Skills Directory (Single Source of Truth):**
- Primary location: `/mnt/d/NCO-Dashboard/.nco-workspace/skills/`
  - `installed/` - All installed skills
  - `templates/` - Skill templates
  - `registry.json` - Central skill registry

**Legacy locations (backward compatibility only):**
- `/mnt/d/NCO-Dashboard/.nco-skills/` - Deprecated, use symlink
- `/mnt/d/NCO-Dashboard/.claude-skills/` - Deprecated

Report:
1. Available skills count
2. Categories
3. Most relevant skills for current context
4. Unified directory status (primary vs legacy)
