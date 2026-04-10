# Rate Limit 체크 중앙화 완료

## 개요

모든 AI rate limit 체크 로직을 중앙화하여 단일 소스에서 관리하도록 개선했습니다. 이제 모든 컴포넌트가 동일한 체크 로직을 사용하여 일관성 있는 rate limit 처리가 가능합니다.

## 문제점

이전에는 rate limit 체크가 여러 곳에 분산되어 있었습니다:

1. `nco-client.ts` - `getRateLimitManager()` 직접 사용
2. `useNCOTask.ts` - `getRateLimitManager()` 직접 사용
3. `unified-chat-engine.ts` - 자체 `rateLimits` Map 관리
4. `useChatLogic.ts` - `aiInfo?.isRateLimited` 체크
5. `ai-security-team.ts` - `role.status === 'rate_limited'` 체크

이로 인해:
- **체크 불일치**: 각 컴포넌트가 다른 소스를 확인하여 결과가 달라질 수 있음
- **누락 가능**: 일부 컴포넌트에서 체크를 빠뜨릴 수 있음
- **유지보수 어려움**: 로직 변경 시 여러 파일 수정 필요

## 해결책

### 중앙화된 Rate Limit Checker 생성

**파일**: `src/lib/rate-limit-checker.ts`

모든 rate limit 체크를 통합하는 중앙 서비스를 생성했습니다:

```typescript
import { rateLimitChecker } from '@/lib/rate-limit-checker';

// 사용 예시
if (!rateLimitChecker.isAvailable('claude-code')) {
  const info = rateLimitChecker.getInfo('claude-code');
  throw new Error(`${info.reason} (retry in ${info.retryAfterFormatted})`);
}
```

### 통합 소스

중앙화된 체크는 다음 소스들을 통합합니다:

1. **RateLimitStore** (SQLite-backed, 가장 권위 있는 소스)
   - SQLite 데이터베이스에 저장된 영구적인 rate limit 상태
   - Dashboard에서 실시간으로 표시되는 상태

2. **RateLimitManager** (플러그인 기반)
   - `.nco-workspace/plugins/rate-limits` 플러그인의 cooldown 추적
   - 에러 응답에서 자동으로 감지된 rate limit

3. **서버 API 상태** (향후 확장 가능)
   - NCO 백엔드에서 제공하는 rate limit 상태

### 체크 우선순위

1. **RateLimitStore** (최우선)
   - SQLite에 저장된 상태가 가장 정확함
   - 만료된 limit은 자동으로 제거됨

2. **RateLimitManager** (보조)
   - RateLimitStore에 없는 경우 플러그인 상태 확인
   - 실시간 cooldown 추적

## 수정된 파일

### 1. `src/lib/rate-limit-checker.ts` (신규)
- 중앙화된 rate limit 체크 서비스
- 모든 소스를 통합하여 일관된 체크 제공

### 2. `src/lib/nco-client.ts`
**변경 전:**
```typescript
const rateLimitManager = getRateLimitManager();
if (!rateLimitManager.isAvailable(input.ai as RateLimitAIProvider)) {
  const info = rateLimitManager.getProviderInfo(input.ai as RateLimitAIProvider);
  const cooldownSec = Math.ceil(info.remainingCooldown / 1000);
  throw new Error(`${input.ai} is rate limited. Wait ${cooldownSec}s or try another AI.`);
}
```

**변경 후:**
```typescript
if (!rateLimitChecker.isAvailable(input.ai)) {
  const info = rateLimitChecker.getInfo(input.ai);
  throw new Error(`${input.ai} is rate limited. ${info.reason || 'Rate limited'} (retry in ${info.retryAfterFormatted})`);
}
```

### 3. `src/hooks/useNCOTask.ts`
- 중앙화된 체크 사용으로 변경
- 더 명확한 에러 메시지 제공

### 4. `src/lib/unified-chat-engine.ts`
- 자체 `rateLimits` Map 대신 중앙화된 체크 사용
- `sendToAI()` 및 `getAvailableAIs()` 메서드 수정

### 5. `src/hooks/useChatLogic.ts`
- `aiInfo?.isRateLimited` 체크 대신 중앙화된 체크 사용
- 더 정확한 rate limit 감지

### 6. `src/lib/security/ai-security-team.ts`
- `role.status === 'rate_limited'` 체크 대신 중앙화된 체크 사용
- 보안 작업에서도 일관된 체크 보장

## 사용법

### 기본 체크

```typescript
import { rateLimitChecker } from '@/lib/rate-limit-checker';

// 단일 AI 체크
if (!rateLimitChecker.isAvailable('claude-code')) {
  const info = rateLimitChecker.getInfo('claude-code');
  console.log(`Rate limited: ${info.reason}`);
  console.log(`Retry in: ${info.retryAfterFormatted}`);
}
```

### 여러 AI 중 사용 가능한 것 찾기

```typescript
import { rateLimitChecker, getFirstAvailableProvider } from '@/lib/rate-limit-checker';

const providers: AIProvider[] = ['gemini', 'claude-code', 'codex'];

// 첫 번째 사용 가능한 AI 찾기
const available = getFirstAvailableProvider(providers);
if (available) {
  console.log(`Using ${available}`);
} else {
  console.log('All AIs are rate limited');
}

// 사용 가능한 모든 AI 목록
const availableList = rateLimitChecker.getAvailableProviders(providers);
console.log(`Available: ${availableList.join(', ')}`);
```

### 편의 함수 사용

```typescript
import {
  isProviderAvailable,
  getRateLimitInfo,
  getFirstAvailableProvider,
  hasAnyAvailableProvider,
} from '@/lib/rate-limit-checker';

// 간단한 체크
if (isProviderAvailable('gemini')) {
  // 사용 가능
}

// 상세 정보
const info = getRateLimitInfo('claude-code');
console.log(`Available: ${info.isAvailable}`);
console.log(`Retry after: ${info.retryAfterFormatted}`);

// 여러 AI 중 하나라도 사용 가능한지 확인
if (hasAnyAvailableProvider(['gemini', 'claude-code'])) {
  // 최소 하나는 사용 가능
}
```

## API 참조

### `rateLimitChecker` 객체

#### `isAvailable(provider: AIProvider): boolean`
AI가 사용 가능한지(rate limited가 아닌지) 확인합니다.

#### `getInfo(provider: AIProvider): RateLimitCheckResult`
AI의 상세 rate limit 정보를 반환합니다.

**반환 타입:**
```typescript
interface RateLimitCheckResult {
  isAvailable: boolean;           // 사용 가능 여부
  isRateLimited: boolean;          // rate limited 여부
  reason: string | null;            // 제한 사유
  retryAfter: number;              // 재시도까지 남은 시간 (초)
  retryAfterMs: number;             // 재시도까지 남은 시간 (밀리초)
  retryAfterFormatted: string;      // 포맷된 시간 (예: "5m 30s")
  source: string | null;            // 제한 소스 (예: "RateLimitStore")
}
```

#### `getAvailableProviders(providers: AIProvider[]): AIProvider[]`
목록에서 사용 가능한 AI만 필터링합니다.

#### `getRateLimitedProviders(providers: AIProvider[]): AIProvider[]`
목록에서 rate limited인 AI만 필터링합니다.

#### `hasAnyAvailable(providers: AIProvider[]): boolean`
목록 중 하나라도 사용 가능한지 확인합니다.

#### `getFirstAvailable(providers: AIProvider[]): AIProvider | null`
목록에서 첫 번째 사용 가능한 AI를 반환합니다.

#### `formatRetryTime(ms: number): string`
밀리초를 사람이 읽기 쉬운 형식으로 변환합니다 (예: "5m 30s").

## 이점

1. **일관성**: 모든 컴포넌트가 동일한 체크 로직 사용
2. **정확성**: 여러 소스를 통합하여 가장 정확한 상태 확인
3. **유지보수성**: 로직 변경 시 한 곳만 수정하면 됨
4. **누락 방지**: 중앙화된 서비스를 통해 모든 체크가 보장됨
5. **확장성**: 새로운 rate limit 소스를 쉽게 추가 가능

## 향후 개선 사항

1. **서버 API 통합**: NCO 백엔드의 rate limit 상태를 실시간으로 동기화
2. **캐싱**: 자주 체크하는 AI의 상태를 메모리에 캐싱하여 성능 향상
3. **이벤트 기반 업데이트**: RateLimitStore 변경 시 자동으로 모든 컴포넌트에 알림
4. **통계 수집**: rate limit 체크 빈도 및 패턴 분석

## 테스트

모든 주요 컴포넌트에서 중앙화된 체크가 올바르게 작동하는지 확인:

```bash
# 린터 체크
npm run lint

# 타입 체크
npx tsc --noEmit
```

## 관련 파일

- `src/lib/rate-limit-checker.ts` - 중앙화된 체크 서비스
- `src/stores/rate-limit-store.ts` - RateLimitStore (SQLite-backed)
- `.nco-workspace/plugins/rate-limits/lib/rate-limit-manager.ts` - RateLimitManager (플러그인)
- `src/lib/rate-limit-parser.ts` - Rate limit 에러 파싱
- `src/lib/rate-limit-storage.ts` - Rate limit 이력 저장
