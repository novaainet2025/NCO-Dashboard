# Rate Limit Store 에러 수정

## 에러 내용

```
TypeError: Cannot read properties of undefined (reading 'status')
    at rateLimitReducer (rate-limit-store.ts:264:18)
    at rate-limit-manager.ts:102:20
```

## 원인

`rateLimitReducer` 함수의 `TICK_COOLDOWN` 케이스에서 `updatedProviders[provider]`가 `undefined`일 수 있는데, `info.status`에 접근하려고 시도했습니다.

```typescript
// 문제 코드
for (const provider of AI_PROVIDERS) {
  const info = updatedProviders[provider];
  
  if (info.status === 'limited' && info.retryAfter) { // ❌ info가 undefined일 수 있음
    // ...
  }
}
```

## 해결 방법

### 1. rate-limit-store.ts 수정

**파일**: `.nco-workspace/plugins/rate-limits/lib/rate-limit-store.ts`

**수정 내용**:
- `info`가 존재하는지 확인하는 null 체크 추가

```typescript
// 수정 후
for (const provider of AI_PROVIDERS) {
  const info = updatedProviders[provider];

  // Skip if provider info doesn't exist
  if (!info) {
    continue;
  }

  if (info.status === 'limited' && info.retryAfter) {
    // ...
  }
}
```

### 2. rate-limit-manager.ts 수정

**파일**: `.nco-workspace/plugins/rate-limits/lib/rate-limit-manager.ts`

**수정 내용**:
- 상태 변경 감지 로직에서도 null 체크 추가

```typescript
// 수정 후
for (const provider of AI_PROVIDERS) {
  const prev = prevState.providers[provider];
  const curr = this.state.providers[provider];

  // Skip if provider info doesn't exist
  if (!prev || !curr) {
    continue;
  }

  if (prev.status !== curr.status) {
    // ...
  }
}
```

## 검증

수정 후 브라우저 콘솔에서 에러가 더 이상 발생하지 않아야 합니다.

## 관련 파일

- `.nco-workspace/plugins/rate-limits/lib/rate-limit-store.ts`
- `.nco-workspace/plugins/rate-limits/lib/rate-limit-manager.ts`
