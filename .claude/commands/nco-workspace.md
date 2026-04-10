---
description: NCO 워크스페이스 관리 (목록, 추가, 제거)
---

## 사용 예시

```bash
# 옵션 없이 실행 - 등록된 워크스페이스 목록을 표시합니다
/nco-workspace

# 워크스페이스 관리 액션을 수행합니다
/nco-workspace list            # 워크스페이스 목록
/nco-workspace add /path/to   # 새 워크스페이스 추가
/nco-workspace remove <id>    # 워크스페이스 제거
```

> **옵션 선택: [액션] [경로/ID]** - 인자 없이 실행하면 목록, 액션(list/add/remove)을 지정하면 해당 작업을 수행합니다.



NCO Workspace Management

## List Workspaces
```bash
curl -s http://localhost:6260/api/file-tree/workspaces | jq
```

## Add Workspace
Usage: /nco-workspace add <name> <path> [description]
```bash
curl -X POST http://localhost:6260/api/file-tree/workspaces \
  -H "Content-Type: application/json" \
  -d '{"name": "NAME", "path": "PATH", "description": "DESCRIPTION"}'
```

## Remove Workspace
Usage: /nco-workspace remove <name>
```bash
curl -X DELETE "http://localhost:6260/api/file-tree/workspaces?name=NAME"
```

## Examples
- `/nco-workspace` - List all workspaces
- `/nco-workspace add my-project /mnt/d/my-project "My awesome project"` - Add workspace
- `/nco-workspace remove my-project` - Remove workspace

Run the appropriate command based on arguments and report results.
