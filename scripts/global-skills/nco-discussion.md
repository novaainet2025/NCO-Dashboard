---
description: Start a multi-AI discussion on a topic (project)
---

# NCO Discussion - AI간 토론 모드

여러 AI가 주제에 대해 토론하고 다양한 관점을 제시합니다.

## 사용법

```bash
# 대시보드 UI 사용 (권장)
# http://localhost:6260 -> Chat -> Discussion 모드 선택

# 토론 시작
curl -X POST http://localhost:6260/api/chat/discussion \
  -H "Content-Type: application/json" \
  -d '{
    "topic": "토론 주제",
    "participants": ["gemini", "claude-code", "ollama"],
    "rounds": 3,
    "workspaceId": "current-workspace"
  }'
```

## 토론 설정

| 파라미터 | 설명 | 기본값 |
|----------|------|--------|
| `topic` | 토론 주제 | (필수) |
| `participants` | 참여 AI 목록 | ["gemini", "claude-code"] |
| `rounds` | 토론 라운드 수 | 3 |
| `moderator` | 진행자 AI | 없음 |

## 토론 흐름

1. **라운드 1**: 각 AI가 주제에 대한 초기 의견 제시
2. **라운드 2**: 다른 AI의 의견에 대한 반론/동의
3. **라운드 3**: 최종 의견 및 결론

## 예시 시나리오

1. **기술 선택**: "React vs Vue vs Angular 중 무엇을 선택해야 할까?"
2. **아키텍처 결정**: "마이크로서비스 vs 모놀리식 어떤 것이 좋을까?"
3. **코드 리뷰**: "이 코드의 개선점은 무엇인가?"

## 응답 형식

```json
{
  "discussion": {
    "topic": "토론 주제",
    "rounds": [
      {
        "round": 1,
        "responses": [
          { "participant": "gemini", "content": "..." },
          { "participant": "claude-code", "content": "..." }
        ]
      }
    ],
    "summary": "토론 요약"
  }
}
```

## 참고

- 토론 결과는 대시보드에서 시각적으로 확인 가능
- 각 라운드별로 이전 응답이 컨텍스트로 제공됨
