---
description: NCO AI 데몬 관리 (목록, 시작, 중지, 재시작)
---

Manage NCO AI daemons. Usage: /nco-daemons [action] [ai-name]

Actions: list, start, stop, restart

```bash
# List all daemons

## 사용 예시

```bash
# 옵션 없이 실행 - 모든 데몬 상태를 표시합니다
/nco-daemons

# 특정 데몬 액션을 수행합니다
/nco-daemons list              # 데몬 목록
/nco-daemons start gemini      # gemini 데몬 시작
/nco-daemons stop ollama       # ollama 데몬 중지
/nco-daemons restart aider     # aider 데몬 재시작
```

> **옵션 선택: [액션] [AI이름]** - 인자 없이 실행하면 전체 목록, 액션(list/start/stop/restart)과 AI 이름을 지정하면 해당 데몬을 제어합니다.

curl -s http://localhost:6200/api/daemons

# Start daemon
curl -s -X POST http://localhost:6200/api/daemons/AI_NAME/start \
  -H "Authorization: Bearer test-token"

# Stop daemon
curl -s -X POST http://localhost:6200/api/daemons/AI_NAME/stop \
  -H "Authorization: Bearer test-token"

# Restart daemon
curl -s -X POST http://localhost:6200/api/daemons/AI_NAME/restart \
  -H "Authorization: Bearer test-token"
```

AI Names: gemini, codex, ollama, claude-code, copilot, cursor-agent

Parse $ARGUMENTS and execute appropriate action. Report daemon status.
