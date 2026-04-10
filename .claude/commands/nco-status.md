---
description: NCO 시스템 헬스 및 AI 프로바이더 상태 확인
---

Check the NCO (Neural CLI Orchestrator) system status:

```bash
# Check engine health

## 사용 예시

```bash
# 그냥 실행 - NCO 시스템 헬스체크를 수행합니다
/nco-status
```

> **옵션 없음** - NCO 엔진, WebSocket, AI 프로바이더 상태를 한번에 확인합니다.

curl -s http://localhost:6200/health

# Check all daemon statuses
curl -s http://localhost:6200/api/daemons

# Check queue status
curl -s http://localhost:6200/api/monitor/queues

# Check WebSocket (port 6201)
nc -z localhost 6201 && echo "WS: OK" || echo "WS: DOWN"
```

Report status for: NCO Engine (port 6200), WebSocket (port 6201), and each AI provider (gemini, codex, ollama, claude-code, copilot, cursor-agent) with daemon status and queue stats.
