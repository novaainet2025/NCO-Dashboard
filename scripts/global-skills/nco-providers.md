---
description: List available NCO AI providers (project)
---

# NCO Providers - AI 제공자 목록

사용 가능한 AI 제공자 목록과 상태를 확인합니다.

## 실행

```bash
# 활성화된 제공자 목록
curl -s http://localhost:6260/api/ai-providers/enabled | jq

# 모든 제공자 상태
curl -s http://localhost:6260/api/ai-providers/status | jq
```

## AI 제공자 목록

| Provider | 설명 | 특징 |
|----------|------|------|
| `gemini` | Google Gemini | 빠른 응답, 멀티모달 |
| `claude-code` | Anthropic Claude | 코드 전문, 정확성 |
| `ollama` | 로컬 Ollama | 프라이버시, 오프라인 |
| `codex` | OpenAI Codex | 코드 생성 |
| `copilot` | GitHub Copilot | IDE 통합 |
| `cursor-agent` | Cursor Agent | 에이전트 모드 |

## 제공자별 설정 확인

```bash
# 특정 제공자 상태
curl -s http://localhost:6260/api/ai-providers/gemini/status | jq
```

## 예상 응답

```json
{
  "providers": [
    {
      "id": "gemini",
      "name": "Google Gemini",
      "enabled": true,
      "status": "ready"
    },
    {
      "id": "claude-code",
      "name": "Anthropic Claude",
      "enabled": true,
      "status": "ready"
    }
  ]
}
```

## Rate Limit 확인

```bash
# Rate Limit 상태
curl -s http://localhost:6260/api/rate-limits | jq
```

## 참고

- 각 제공자는 독립적인 Rate Limit을 가짐
- 대시보드의 AI Status 섹션에서 실시간 상태 확인 가능
