# Rate Limit 감지 수정 완료

## 문제점

Claude Code가 "Limit reached" 메시지를 반환했지만, 시스템이 이를 감지하지 못했습니다.

### 원인
- Task의 `status`가 `completed`이고 `exitCode`가 `1`인 경우에도 `response` 필드에 rate limit 메시지가 있을 수 있음
- `waitForTask`에서 `response` 필드를 체크하지 않음
- `unified-chat-engine`에서도 `response` 필드를 체크하지 않음

## 수정 사항

### 1. `nco-client.ts` - `waitForTask` 수정
- Task가 완료되었을 때 `response` 필드를 체크하여 rate limit 메시지 감지
- `exitCode: 1`이면 실패로 처리
- Rate limit 감지 시 `detectRateLimitError` 호출

### 2. `unified-chat-engine.ts` - `sendToAI` 수정
- `response` 필드를 체크하여 rate limit 메시지 감지
- Rate limit 감지 시 `markAIAsRateLimited` 호출
- `status: 'rate_limited'`로 반환

## 테스트

Claude Code에 다시 요청해서 rate limit이 제대로 감지되는지 확인해야 합니다.
