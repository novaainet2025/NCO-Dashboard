# Rate Limit 표시 문제 해결 요약

## 문제 진단 결과

### 발견된 문제들

1. **`/api/rate-limits/state`가 `null` 반환**
   - 원인: 상태 파일이 없거나 만료되면 `null` 반환
   - 영향: 프론트엔드가 rate limit 상태를 받을 수 없음

2. **`/api/chat/ais`가 rate limit 정보 누락**
   - 원인: Mock 데이터만 반환하고 rate limit 상태와 동기화 안 됨
   - 영향: Chat UI에서 rate limit 표시 안 됨

3. **Rate limit 감지 후 프론트엔드 동기화 누락**
   - 원인: RateLimitStore가 상태 파일에 저장하지만 API가 이를 읽지 않음
   - 영향: Rate limit이 감지되어도 UI에 표시되지 않음

## 해결 방법

### 1. `/api/rate-limits/state` 개선

**수정 파일**: `vite-rate-limit-plugin.ts`

**변경 사항**:
- 상태 파일이 없거나 비어있을 때 SQLite 히스토리에서 상태 재구성
- 최근 1시간 내 rate limit 이벤트를 기반으로 상태 생성
- 재구성된 상태를 파일에 저장하여 다음 요청 시 빠른 응답

```typescript
// GET /api/rate-limits/state - Get current rate limit state
if (url === '/api/rate-limits/state' && req.method === 'GET') {
  let state = loadRateLimitState();

  // If state is null or expired, build from SQLite history
  if (!state || !state.providers || Object.keys(state.providers).length === 0) {
    // Get recent rate limit events from SQLite (last hour)
    const oneHourAgo = Date.now() - 60 * 60 * 1000;
    const recentEvents = historyStore.filter(e => e.timestamp >= oneHourAgo);
    
    // Build state from recent events
    // ... (상태 재구성 로직)
  }
}
```

### 2. `/api/chat/ais` 개선

**수정 파일**: `vite-chat-plugin.ts`

**변경 사항**:
- `mergeLocalRateLimits` 함수 개선: 만료된 rate limit 자동 제거
- RateLimitStore 상태와 동기화: `/api/rate-limits/state`에서 추가 정보 가져오기
- Rate limit 정보가 있으면 `isRateLimited` 및 `rateLimitInfo` 설정

```typescript
// Fallback to mock - also apply local rate limits
const mockAIs = [...MOCK_AIS];
mergeLocalRateLimits(mockAIs);

// Also check RateLimitStore from SQLite for additional rate limits
try {
  const rateLimitStateRes = await fetch('http://localhost:6260/api/rate-limits/state');
  if (rateLimitStateRes.ok) {
    const rateLimitData = await rateLimitStateRes.json();
    const rateLimitState = rateLimitData.state;
    
    if (rateLimitState?.providers) {
      // Apply rate limits from store
      for (const ai of mockAIs) {
        const providerState = rateLimitState.providers[ai.id];
        if (providerState?.status === 'limited') {
          ai.isRateLimited = true;
          ai.rateLimitInfo = { /* ... */ };
        }
      }
    }
  }
} catch (e) {
  console.warn('[vite-chat-plugin] Failed to fetch rate limit state:', e);
}
```

### 3. `mergeLocalRateLimits` 함수 개선

**변경 사항**:
- 만료된 rate limit 자동 제거
- 남은 시간 계산 정확도 향상
- 로깅 추가로 디버깅 용이

```typescript
function mergeLocalRateLimits(ais: Array<{ id: string; isRateLimited?: boolean; rateLimitInfo?: unknown }>): void {
  const state = loadRateLimitState();

  for (const ai of ais) {
    const providerState = state?.providers?.[ai.id];
    if (providerState && isLocallyRateLimited(ai.id)) {
      const resetTime = providerState.limitedAt! + (providerState.retryAfter! * 1000);
      const now = Date.now();
      const remainingMs = Math.max(0, resetTime - now);
      
      if (remainingMs > 0) {
        // Rate limit still active
        ai.isRateLimited = true;
        ai.rateLimitInfo = { /* ... */ };
      } else {
        // Rate limit expired, clear it
        ai.isRateLimited = false;
        ai.rateLimitInfo = undefined;
      }
    }
  }
}
```

## 테스트 방법

### 1. Rate Limit 상태 확인

```bash
# API 상태 확인
curl http://localhost:6260/api/rate-limits/state | jq '.'

# Chat AIs 확인
curl http://localhost:6260/api/chat/ais | jq '.ais[] | {id, isRateLimited, rateLimitInfo}'
```

### 2. Rate Limit 시뮬레이션

1. Rate limit 이벤트 생성:
```bash
curl -X POST http://localhost:6260/api/rate-limits/history \
  -H "Content-Type: application/json" \
  -d '{
    "provider": "claude-code",
    "cooldownMs": 300000,
    "errorMessage": "Rate limit exceeded",
    "source": "test"
  }'
```

2. 상태 확인:
```bash
curl http://localhost:6260/api/rate-limits/state | jq '.state.providers["claude-code"]'
```

3. Chat AIs 확인:
```bash
curl http://localhost:6260/api/chat/ais | jq '.ais[] | select(.id == "claude-code")'
```

### 3. UI 확인

1. 대시보드 접속: http://localhost:6260/dashboard
2. Chat 페이지 접속: http://localhost:6260/chat
3. Rate limit 표시 확인:
   - AI 선택 드롭다운에서 rate limited AI가 비활성화되어 있는지
   - Rate limit 배지/표시가 있는지
   - 쿨다운 타이머가 표시되는지

## 예상 결과

### 수정 전
- ❌ `/api/rate-limits/state`가 `null` 반환
- ❌ `/api/chat/ais`에 rate limit 정보 없음
- ❌ UI에 rate limit 표시 안 됨

### 수정 후
- ✅ `/api/rate-limits/state`가 SQLite에서 상태 재구성
- ✅ `/api/chat/ais`에 rate limit 정보 포함
- ✅ UI에 rate limit 표시됨
- ✅ 만료된 rate limit 자동 제거

## 추가 개선 사항

1. **실시간 동기화**: WebSocket을 통한 rate limit 상태 실시간 업데이트
2. **캐싱 최적화**: 상태 파일과 SQLite 간 동기화 최적화
3. **에러 처리**: API 실패 시 fallback 메커니즘 강화

## 관련 파일

- `vite-rate-limit-plugin.ts` - Rate limit API 플러그인
- `vite-chat-plugin.ts` - Chat API 플러그인
- `src/stores/rate-limit-store.ts` - Rate limit 상태 관리
- `src/lib/rate-limit-checker.ts` - 중앙화된 rate limit 체크 서비스
