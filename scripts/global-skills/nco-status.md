---
description: Check NCO system health and AI provider status (project)
---

# NCO 시스템 상태 확인

NCO 시스템 및 AI 제공자 상태를 확인합니다.

## 실행

```bash
# 1. NCO API 헬스체크
curl -s http://localhost:6200/health | jq

# 2. AI 제공자 상태 확인
curl -s http://localhost:6260/api/ai-providers/enabled | jq

# 3. Redis 상태 확인
redis-cli ping

# 4. 워크스페이스 목록 확인
curl -s http://localhost:6260/api/workspaces | jq '.workspaces[] | {id, name, path}'
```

## 예상 출력

### NCO API Health
```json
{
  "status": "healthy",
  "version": "1.0.0",
  "uptime": 12345
}
```

### AI Providers
```json
{
  "providers": ["gemini", "claude-code", "ollama", "codex", "copilot", "cursor-agent"]
}
```

## 문제 해결

NCO API가 응답하지 않으면:
```bash
# NCO 시스템 시작
/mnt/d/NCO-Dashboard/scripts/start-nco.sh
```
