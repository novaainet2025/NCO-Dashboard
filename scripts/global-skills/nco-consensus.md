---
description: Start a consensus mode where AIs reach agreement (project)
---

# NCO Consensus - AI간 합의 모드

여러 AI가 합의에 도달할 때까지 토론합니다.

## 사용법

```bash
# 대시보드 UI 사용 (권장)
# http://localhost:6260 -> Chat -> Consensus 모드 선택

# 합의 시작
curl -X POST http://localhost:6260/api/chat/consensus \
  -H "Content-Type: application/json" \
  -d '{
    "question": "합의할 질문",
    "participants": ["gemini", "claude-code", "ollama"],
    "threshold": 0.8,
    "maxRounds": 5,
    "workspaceId": "current-workspace"
  }'
```

## 합의 설정

| 파라미터 | 설명 | 기본값 |
|----------|------|--------|
| `question` | 합의할 질문/주제 | (필수) |
| `participants` | 참여 AI 목록 | ["gemini", "claude-code"] |
| `threshold` | 합의 임계값 (0.0-1.0) | 0.8 |
| `maxRounds` | 최대 라운드 수 | 5 |

## 합의 프로세스

1. **투표**: 각 AI가 질문에 대한 답변 제시
2. **비교**: 답변들 간의 유사도 계산
3. **조정**: 유사도가 임계값 미만이면 재토론
4. **합의**: 임계값 이상의 유사도 달성 시 합의 완료

## 예시 시나리오

1. **버그 원인 분석**: "이 버그의 원인은 무엇인가?"
2. **최적 솔루션 선택**: "이 문제의 최선의 해결책은?"
3. **코드 품질 평가**: "이 코드의 품질 점수는?"

## 응답 형식

```json
{
  "consensus": {
    "achieved": true,
    "rounds": 3,
    "finalAnswer": "합의된 답변",
    "confidence": 0.85,
    "participants": {
      "gemini": { "agreed": true, "opinion": "..." },
      "claude-code": { "agreed": true, "opinion": "..." }
    }
  }
}
```

## 참고

- 합의가 달성되지 않으면 각 AI의 개별 의견과 분석 결과 제공
- threshold 값이 높을수록 더 엄격한 합의 필요
