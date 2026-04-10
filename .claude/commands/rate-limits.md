---
description: AI Rate Limit 실시간 모니터링 및 관리 시스템
---

# Rate Limits Plugin


## 사용 예시

```bash
# 그냥 실행 - 모든 AI 프로바이더의 Rate Limit 상태를 표시합니다
/rate-limits
```

> **옵션 없음** - 6개 프로바이더의 현재 사용량, 남은 할당량, 리셋 시간을 실시간으로 모니터링합니다.

AI Rate Limit 실시간 모니터링 및 관리 시스템

## 개요

이 플러그인은 NCO Dashboard에서 6개 AI Provider (Gemini, Codex, Ollama, Claude Code, Cursor Agent, Copilot)의 Rate Limit 상태를 실시간으로 모니터링하고 관리합니다.

### 핵심 기능

- **실시간 Rate Limit 감지**: API 응답에서 자동으로 Rate Limit 감지
- **자동 쿨다운 관리**: Rate limit 해제까지 남은 시간 자동 계산
- **작업 자동 제외**: Rate limit 적용된 AI를 작업 할당에서 자동 제외
- **상태 영속화**: LocalStorage에 상태 저장하여 페이지 새로고침 후에도 유지
- **실시간 UI 업데이트**: React Hook/Context 기반 실시간 상태 공유

## 설치 및 설정

### 1. Provider 설정 (App 최상위)

```tsx
// App.tsx 또는 main.tsx
import { RateLimitProvider } from '@/plugins/rate-limits';

function App() {
  return (
    <RateLimitProvider
      config={{
        checkInterval: 5000,      // 상태 체크 간격 (ms)
        retryAfterDefault: 60000, // 기본 재시도 대기 시간 (ms)
        notifyOnLimitHit: true    // Rate limit 발생 시 콘솔 알림
      }}
    >
      <Dashboard />
    </RateLimitProvider>
  );
}
```

### 2. 기본 사용법

```tsx
import { useRateLimits } from '@/plugins/rate-limits';

function AISelector() {
  const {
    availableProviders,  // 사용 가능한 AI 목록
    limitedProviders,    // Rate limit 적용된 AI 목록
    isAvailable,         // 특정 AI 사용 가능 여부 확인
    systemStatus         // 전체 시스템 상태 (healthy/degraded/critical)
  } = useRateLimits();

  return (
    <div>
      <p>사용 가능: {availableProviders.join(', ')}</p>
      <p>제한됨: {limitedProviders.join(', ')}</p>

      {availableProviders.map(ai => (
        <button
          key={ai}
          disabled={!isAvailable(ai)}
        >
          {ai}
        </button>
      ))}
    </div>
  );
}
```

## API 레퍼런스

### Hooks

#### `useRateLimits()`

전체 Rate Limit 상태를 구독하는 메인 훅

```typescript
const {
  state,              // 전체 상태 객체
  availableProviders, // AIProvider[] - 사용 가능한 AI 목록
  limitedProviders,   // AIProvider[] - 제한된 AI 목록
  systemStatus,       // 'healthy' | 'degraded' | 'critical'
  isAvailable,        // (provider: AIProvider) => boolean
  getProviderInfo,    // (provider: AIProvider) => AIRateLimitInfo
  setLimit,           // (provider, retryAfter, error?) => void
  clearLimit,         // (provider) => void
  reset,              // () => void - 전체 상태 초기화
  lastEvent           // RateLimitEvent | null
} = useRateLimits();
```

#### `useAIAvailability(provider)`

특정 AI의 상태만 구독하는 경량 훅

```typescript
const {
  isAvailable,       // boolean
  info,              // AIRateLimitInfo
  remainingCooldown  // number (ms)
} = useAIAvailability('gemini');
```

#### `useBestAvailableAI(preferredOrder?)`

현재 사용 가능한 최적의 AI 반환

```typescript
const bestAI = useBestAvailableAI();
// 기본 우선순위: gemini > codex > claude-code > ollama > cursor-agent > copilot

const customBestAI = useBestAvailableAI(['codex', 'gemini', 'ollama']);
// 커스텀 우선순위
```

#### `useRateLimitEvents(filter?)`

Rate Limit 이벤트 스트림 구독

```typescript
const events = useRateLimitEvents();
// 모든 이벤트

const limitEvents = useRateLimitEvents(
  event => event.type === 'limit_hit'
);
// 필터링된 이벤트
```

### Components

#### `<RateLimitIndicator />`

개별 AI의 상태를 시각적으로 표시

```tsx
<RateLimitIndicator
  provider="gemini"
  size="md"           // 'sm' | 'md' | 'lg'
  showDetails={true}  // 요청 수 표시
  showCooldown={true} // 남은 시간 표시
  onClick={() => {}}
/>
```

#### `<RateLimitDot />`

간단한 상태 도트 인디케이터

```tsx
<RateLimitDot provider="gemini" size="sm" />
```

#### `<RateLimitDashboard />`

전체 AI 상태 대시보드

```tsx
<RateLimitDashboard
  compact={false}      // 컴팩트 모드
  showEventLog={true}  // 이벤트 로그 표시
  onProviderClick={(provider) => {}}
/>
```

#### `<RateLimitMiniWidget />`

사이드바/헤더용 미니 위젯

```tsx
<RateLimitMiniWidget />
// 표시: "5/6 AI (1 limited)"
```

### Core Library

#### `RateLimitManager`

싱글톤 매니저 클래스

```typescript
import { getRateLimitManager } from '@/plugins/rate-limits';

const manager = getRateLimitManager();

// HTTP 응답 처리 (자동 Rate Limit 감지)
const { isLimited, retryAfter } = manager.handleResponse('gemini', response);

// 수동 Rate Limit 설정
manager.setLimit('gemini', 60000, 'Rate limit exceeded');

// 이벤트 구독
const unsubscribe = manager.addEventListener((event) => {
  console.log('Rate Limit Event:', event);
});
```

## 타입 정의

### AIProvider

```typescript
type AIProvider =
  | 'gemini'
  | 'codex'
  | 'ollama'
  | 'claude-code'
  | 'cursor-agent'
  | 'copilot';
```

### AIRateLimitInfo

```typescript
interface AIRateLimitInfo {
  provider: AIProvider;
  status: 'available' | 'limited' | 'cooldown' | 'error' | 'unknown';
  isAvailable: boolean;
  limitedAt: number | null;
  retryAfter: number | null;
  remainingCooldown: number;
  recentRequestCount: number;
  lastError: string | null;
  lastCheckedAt: number;
  consecutiveFailures: number;
}
```

### RateLimitEvent

```typescript
interface RateLimitEvent {
  type: 'limit_hit' | 'limit_cleared' | 'cooldown_start' | 'cooldown_end' | 'error' | 'status_change';
  provider: AIProvider;
  timestamp: number;
  details?: {
    previousStatus?: RateLimitStatus;
    newStatus?: RateLimitStatus;
    retryAfter?: number;
    error?: string;
  };
}
```

## 통합 예제

### API 클라이언트 통합

```typescript
import { getRateLimitManager } from '@/plugins/rate-limits';

async function callAI(provider: AIProvider, prompt: string) {
  const manager = getRateLimitManager();

  // 사용 가능 여부 먼저 확인
  if (!manager.isAvailable(provider)) {
    const info = manager.getProviderInfo(provider);
    throw new Error(`${provider} is rate limited. Retry after ${info.remainingCooldown}ms`);
  }

  try {
    const response = await fetch(`/api/ai/${provider}`, {
      method: 'POST',
      body: JSON.stringify({ prompt })
    });

    // 응답에서 Rate Limit 자동 감지
    const { isLimited, retryAfter } = manager.handleResponse(provider, response);

    if (isLimited) {
      throw new Error(`Rate limited. Retry after ${retryAfter}ms`);
    }

    return await response.json();
  } catch (error) {
    manager.handleError(provider, error);
    throw error;
  }
}
```

### Smart Task Router 통합

```typescript
import { useBestAvailableAI, useRateLimits } from '@/plugins/rate-limits';

function SmartTaskRouter({ task }) {
  const { isAvailable } = useRateLimits();
  const bestAI = useBestAvailableAI();

  // Rate limit 상태를 고려한 AI 선택
  const selectAI = (preferredAI: AIProvider) => {
    if (isAvailable(preferredAI)) {
      return preferredAI;
    }
    return bestAI; // 사용 가능한 최선의 AI로 폴백
  };

  const targetAI = selectAI(task.preferredAI);

  if (!targetAI) {
    return <div>모든 AI가 Rate Limited 상태입니다. 잠시 후 다시 시도해주세요.</div>;
  }

  return <TaskExecutor ai={targetAI} task={task} />;
}
```

## 파일 구조

```
.nco-workspace/plugins/rate-limits/
├── plugin.json           # 플러그인 메타데이터
├── index.ts              # 메인 진입점 및 export
├── README.md             # 이 문서
├── lib/
│   ├── types.ts          # 타입 정의
│   ├── rate-limit-store.ts    # 상태 관리 (리듀서)
│   └── rate-limit-manager.ts  # 싱글톤 매니저
├── hooks/
│   └── useRateLimits.ts  # React Hooks
├── components/
│   ├── RateLimitContext.tsx    # React Context & Provider
│   ├── RateLimitIndicator.tsx  # 상태 인디케이터
│   └── RateLimitDashboard.tsx  # 대시보드 컴포넌트
└── __tests__/            # 테스트 파일
```

## 버전 히스토리

### v1.0.0 (2025-11-27)
- 초기 릴리스
- 6개 AI Provider 지원
- 실시간 모니터링 기능
- React Hook/Context 제공
- UI 컴포넌트 제공

---

**Author:** Claude
**Priority:** P0 (Core System)
**Last Updated:** 2025-11-27
