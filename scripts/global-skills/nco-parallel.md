---
description: Send message to multiple AIs in parallel (project)
---

# NCO Parallel - 여러 AI에게 동시 요청

여러 AI 제공자에게 동시에 메시지를 보내고 응답을 비교합니다.

## 사용법

```bash
# 대시보드 UI 사용 (권장)
# http://localhost:6260 -> Chat -> Parallel 모드 선택

# 또는 API 직접 호출
curl -X POST http://localhost:6260/api/chat/parallel \
  -H "Content-Type: application/json" \
  -d '{
    "providers": ["gemini", "claude-code", "ollama"],
    "prompt": "여러분의 의견을 들려주세요",
    "workspaceId": "current-workspace"
  }'
```

## 사용 가능한 AI 제공자

| Provider | 설명 |
|----------|------|
| `gemini` | Google Gemini |
| `claude-code` | Anthropic Claude |
| `ollama` | 로컬 Ollama |
| `codex` | OpenAI Codex |
| `copilot` | GitHub Copilot |
| `cursor-agent` | Cursor Agent |

## 예시 시나리오

1. **코드 리뷰**: 여러 AI에게 같은 코드를 보여주고 다양한 관점의 리뷰 수집
2. **문제 해결**: 같은 문제에 대한 여러 해결책 비교
3. **번역**: 여러 AI의 번역 결과 비교

## 응답 형식

```json
{
  "responses": [
    { "provider": "gemini", "content": "...", "duration": 1234 },
    { "provider": "claude-code", "content": "...", "duration": 2345 },
    { "provider": "ollama", "content": "...", "duration": 3456 }
  ],
  "totalDuration": 3456
}
```

## 참고

- 모든 AI가 동시에 응답하므로 가장 느린 AI의 응답 시간이 전체 시간
- Rate Limit에 주의하세요
