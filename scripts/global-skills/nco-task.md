---
description: Submit a task to NCO AI provider (usage: /nco-task provider prompt) (project)
---

# NCO Task 실행

특정 AI 제공자에게 작업을 요청합니다.

## 사용법

```
/nco-task <provider> <prompt>
```

## AI 제공자 목록

| Provider | 설명 |
|----------|------|
| `gemini` | Google Gemini |
| `claude-code` | Anthropic Claude |
| `ollama` | 로컬 Ollama |
| `codex` | OpenAI Codex |
| `copilot` | GitHub Copilot |
| `cursor-agent` | Cursor Agent |

## 예시

```bash
# Gemini에게 작업 요청
curl -X POST http://localhost:6200/api/task \
  -H "Content-Type: application/json" \
  -d '{
    "provider": "gemini",
    "prompt": "사용자 요청 내용",
    "workspaceId": "current-workspace"
  }'
```

## 응답 스트리밍

실시간 응답을 받으려면 SSE 엔드포인트 사용:
```bash
curl -N http://localhost:6260/api/chat/stream \
  -H "Content-Type: application/json" \
  -d '{"provider": "gemini", "prompt": "요청 내용"}'
```

## 참고

- 현재 워크스페이스 설정은 `.nco/config.json`에서 확인
- 작업 결과는 NCO Dashboard에서 확인 가능
