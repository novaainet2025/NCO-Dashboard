# Chat Mode Integration Guide

**Version:** 1.0.0
**Date:** 2026-01-20

이 문서는 Self-Healing 및 Session Memory를 Chat 모드에 통합하는 방법을 설명합니다.

---

## 1. Self-Healing 통합

### 1.1 useResilientNCOTask 사용

기존 `useNCOTask` 대신 `useResilientNCOTask`를 사용하면 자동 복구 기능이 적용됩니다.

```tsx
// Before (기존 방식)
import { useNCOTask } from '@/hooks/useNCOTask';

const { submitTask, response, isLoading } = useNCOTask('claude-code');

// After (Self-Healing 적용)
import { useResilientNCOTask } from '@/hooks/useResilientNCOTask';

const {
  submitTask,
  response,
  isLoading,
  activeProvider,      // 현재 사용 중인 프로바이더 (fallback 시 변경됨)
  recoveryAttempts,    // 복구 시도 횟수
  isFallbackActive,    // fallback 진행 중 여부
} = useResilientNCOTask('claude-code', {
  enableSelfHealing: true,
  fallbackProviders: ['gemini', 'opencode', 'ollama'],
  maxRetries: 3,
  onProviderFallback: (from, to) => {
    console.log(`Provider fallback: ${from} → ${to}`);
  },
});
```

### 1.2 IndividualChat.tsx 적용 예시

```tsx
// src/components/chat/modes/IndividualChat.tsx

import { useResilientNCOTask } from '@/hooks/useResilientNCOTask';

export function IndividualChat({ provider }: { provider: AIProvider }) {
  const {
    submitTask,
    response,
    isLoading,
    error,
    activeProvider,
    isFallbackActive,
  } = useResilientNCOTask(provider, {
    enableSelfHealing: true,
    fallbackProviders: ['gemini', 'opencode'],
    onProviderFallback: (from, to) => {
      // 사용자에게 알림
      toast.info(`${from} 실패, ${to}로 전환됨`);
    },
  });

  const handleSend = async (message: string) => {
    await submitTask({
      prompt: message,
      metadata: { source: 'IndividualChat' },
    });
  };

  return (
    <div>
      {isFallbackActive && (
        <div className="text-yellow-500">
          프로바이더 전환 중... ({activeProvider})
        </div>
      )}
      {/* ... rest of component */}
    </div>
  );
}
```

### 1.3 useAutoHealingTask (간편 버전)

```tsx
import { useAutoHealingTask } from '@/hooks/useResilientNCOTask';

// 기본 설정으로 자동 복구 활성화
const task = useAutoHealingTask('claude-code');
```

---

## 2. Session Memory 통합

### 2.1 useChatMemory 사용

```tsx
import { useChatMemory } from '@/hooks/useChatMemory';

function ChatComponent({ sessionId }: { sessionId: string }) {
  const {
    messages,              // 저장된 메시지 목록
    context,               // 요약된 컨텍스트
    addUserMessage,        // 사용자 메시지 추가
    addAssistantMessage,   // AI 응답 추가
    getContextForPrompt,   // LLM 프롬프트용 컨텍스트 생성
    getRecentMessages,     // 최근 N개 메시지 가져오기
    clearSession,          // 세션 초기화
    stats,                 // 메모리 통계
  } = useChatMemory(sessionId, {
    userId: 'user_123',
    autoLoad: true,
    maxMessages: 50,
  });

  const handleSend = async (message: string) => {
    // 1. 메시지 저장
    await addUserMessage(message);

    // 2. 컨텍스트와 함께 프롬프트 생성
    const contextStr = getContextForPrompt(500);
    const enhancedPrompt = contextStr
      ? `${contextStr}\n\n[User]: ${message}`
      : message;

    // 3. AI 호출
    const response = await callAI(enhancedPrompt);

    // 4. 응답 저장
    await addAssistantMessage(response, 'claude-code');
  };

  return (
    <div>
      <div className="text-sm text-gray-500">
        Messages: {stats.messageCount} | Redis: {stats.isRedisAvailable ? '✅' : '❌'}
      </div>
      {messages.map(msg => (
        <MessageBubble key={msg.id} message={msg} />
      ))}
    </div>
  );
}
```

### 2.2 useEnhancedPrompt (프롬프트 자동 강화)

```tsx
import { useEnhancedPrompt } from '@/hooks/useChatMemory';

function SmartChat({ sessionId }: { sessionId: string }) {
  const {
    messages,
    addUserMessage,
    addAssistantMessage,
    enhancePrompt,              // 컨텍스트로 프롬프트 강화
    enhanceWithRecentMessages,  // 최근 대화로 프롬프트 강화
  } = useEnhancedPrompt(sessionId);

  const handleSend = async (message: string) => {
    await addUserMessage(message);

    // 자동으로 세션 컨텍스트 추가
    const enhanced = enhancePrompt(message, 500);

    // 또는 최근 대화 추가
    const withHistory = enhanceWithRecentMessages(message, 5);

    const response = await callAI(enhanced);
    await addAssistantMessage(response, 'gemini');
  };
}
```

### 2.3 DiscussionChat.tsx 적용 예시

```tsx
// src/components/chat/modes/DiscussionChat.tsx

import { useChatMemory } from '@/hooks/useChatMemory';
import { useResilientNCOTask } from '@/hooks/useResilientNCOTask';

export function DiscussionChat({ sessionId, providers }: Props) {
  // Session Memory
  const memory = useChatMemory(sessionId, {
    autoLoad: true,
    maxMessages: 100,
  });

  // Self-Healing Task
  const task = useResilientNCOTask('claude-code', {
    enableSelfHealing: true,
  });

  const handleTurn = async (provider: AIProvider, message: string) => {
    // 메시지 저장
    await memory.addUserMessage(message);

    // 컨텍스트 강화
    const context = memory.getContextForPrompt(300);
    const recentHistory = memory.getRecentMessages(5)
      .map(m => `${m.role}: ${m.content.slice(0, 100)}`)
      .join('\n');

    const prompt = `[Context]\n${context}\n\n[Recent]\n${recentHistory}\n\n[Topic]\n${message}`;

    // 복구 가능한 태스크 실행
    await task.submitTask({ prompt }, provider);

    // 응답 저장
    if (task.response) {
      await memory.addAssistantMessage(task.response, provider);
    }
  };

  return (
    <div>
      {/* Memory Status */}
      <div className="flex gap-2 text-xs text-gray-400">
        <span>💾 {memory.stats.messageCount} messages</span>
        {memory.stats.hasContext && <span>📝 Context available</span>}
        {task.isFallbackActive && <span>🔄 Fallback: {task.activeProvider}</span>}
      </div>

      {/* Messages */}
      {memory.messages.map(msg => (
        <ChatMessage key={msg.id} {...msg} />
      ))}
    </div>
  );
}
```

---

## 3. 조합 사용 패턴

### 3.1 완전 통합 예시

```tsx
import { useChatMemory, useEnhancedPrompt } from '@/hooks/useChatMemory';
import { useResilientNCOTask } from '@/hooks/useResilientNCOTask';
import { enhancePromptWithRAG } from '@/lib/chat-rag-enhancer';

export function FullyIntegratedChat({ sessionId, provider }: Props) {
  // 1. Session Memory
  const memory = useEnhancedPrompt(sessionId, {
    userId: getUserId(),
    autoLoad: true,
  });

  // 2. Self-Healing Task
  const task = useResilientNCOTask(provider, {
    enableSelfHealing: true,
    fallbackProviders: ['gemini', 'opencode'],
  });

  // 3. RAG 상태
  const [ragEnabled, setRagEnabled] = useState(true);

  const handleSend = async (message: string) => {
    // Step 1: 메시지 저장
    await memory.addUserMessage(message);

    // Step 2: 세션 컨텍스트로 프롬프트 강화
    let prompt = memory.enhancePrompt(message, 500);

    // Step 3: RAG 컨텍스트 추가 (선택적)
    if (ragEnabled) {
      const { enhanced, ragUsed } = await enhancePromptWithRAG(prompt);
      if (ragUsed) {
        prompt = enhanced;
      }
    }

    // Step 4: Self-Healing 태스크 실행
    await task.submitTask({
      prompt,
      metadata: {
        source: 'FullyIntegratedChat',
        sessionId,
        hasMemoryContext: true,
        hasRAGContext: ragEnabled,
      },
    });

    // Step 5: 응답 저장
    if (task.response) {
      await memory.addAssistantMessage(
        task.response,
        task.activeProvider,
        { recoveryAttempts: task.recoveryAttempts }
      );
    }
  };

  return (
    <ChatUI
      messages={memory.messages}
      isLoading={task.isLoading}
      error={task.error}
      stats={{
        memory: memory.stats,
        activeProvider: task.activeProvider,
        isFallback: task.isFallbackActive,
      }}
      onSend={handleSend}
      onClear={memory.clearSession}
    />
  );
}
```

---

## 4. API Reference

### useResilientNCOTask Options

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `enableSelfHealing` | boolean | true | Self-Healing 활성화 |
| `fallbackProviders` | AIProvider[] | ['gemini', 'opencode', 'ollama'] | 대체 프로바이더 목록 |
| `maxRetries` | number | 3 | 최대 재시도 횟수 |
| `onRecoveryAttempt` | function | - | 복구 시도 시 콜백 |
| `onProviderFallback` | function | - | 프로바이더 전환 시 콜백 |

### useChatMemory Options

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `userId` | string | - | 사용자 ID (선호 설정용) |
| `autoLoad` | boolean | true | 마운트 시 자동 로드 |
| `maxMessages` | number | 100 | 상태에 유지할 최대 메시지 수 |
| `onMessagesLoaded` | function | - | 메시지 로드 완료 콜백 |
| `onContextUpdated` | function | - | 컨텍스트 업데이트 콜백 |

---

## 5. 마이그레이션 체크리스트

### Chat 모드별 적용 상태

| Chat Mode | Self-Healing | Session Memory | Status |
|-----------|--------------|----------------|--------|
| IndividualChat | ✅ Ready | ✅ Ready | 적용 대기 |
| DiscussionChat | ✅ Ready | ✅ Ready | 적용 대기 |
| ParallelChat | ✅ Ready | ✅ Ready | 적용 대기 |
| ConsensusChat | ✅ Ready | ✅ Ready | 적용 대기 |
| DelegationChat | ✅ Ready | ✅ Ready | 적용 대기 |
| AgentChat | ✅ Ready | ✅ Ready | 적용 대기 |
| AnalysisChat | ✅ Ready | ✅ Ready | 적용 대기 |
| WorkflowChat | ✅ Ready | ✅ Ready | 적용 대기 |
| UnifiedAgentMode | ✅ Ready | ✅ Ready | 적용 대기 |

### 적용 순서 권장

1. IndividualChat (가장 단순, 테스트 용이)
2. DiscussionChat (메인 모드)
3. ParallelChat
4. 나머지 모드들

---

**문서 버전:** 1.0.0
**다음 단계:** E2E 테스트 작성 후 점진적 적용
