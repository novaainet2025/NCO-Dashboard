# MANDATORY: Realtime Session Persistence Rules

**Version:** 1.0.0
**Created:** 2026-01-14
**Priority:** P0 - ABSOLUTE

## Background

2026-01-14 대시보드에서 세션 메시지가 표시되지 않는 문제 발생.
원인: 메시지가 메모리에만 저장되고 DB에 저장되지 않음.

## Core Principle (핵심 원칙)

```
메모리 저장 + DB 저장 = 실시간 지속성
Memory Store + DB Store = Real-time Persistence
```

## Mandatory Rules (필수 규칙)

### Rule 1: 세션 생성 시 즉시 DB 저장

```typescript
// CORRECT - 세션 생성 후 즉시 DB 저장
sessionsStore.set(sessionId, session);
saveSessionToDB(session);  // MANDATORY

// WRONG - 메모리에만 저장
sessionsStore.set(sessionId, session);
// Missing: saveSessionToDB(session)
```

### Rule 2: 메시지 추가 시 즉시 DB 저장

```typescript
// CORRECT - 메시지 추가 후 즉시 DB 저장
messages.push(message);
messagesStore.set(session.id, messages);
saveMessageToDB(message);  // MANDATORY

// WRONG - 메모리에만 저장
messages.push(message);
messagesStore.set(session.id, messages);
// Missing: saveMessageToDB(message)
```

### Rule 3: 완료 시가 아닌 실시간 저장

| 저장 시점 | 설명 |
|----------|------|
| 세션 생성 | `saveSessionToDB()` 호출 |
| 메시지 추가 | `saveMessageToDB()` 호출 |
| 상태 변경 | `updateSessionStatusInDB()` 호출 |
| 완료 시 | `saveDiscussionToDatabase()` 호출 (최종 요약 포함) |

## Checklist for Code Review

메시지/세션 저장 코드 작성 시 확인:

- [ ] `sessionsStore.set()` 후 `saveSessionToDB()` 호출 확인
- [ ] `messagesStore.set()` 후 `saveMessageToDB()` 호출 확인
- [ ] 서버 재시작 후에도 데이터 유지 확인
- [ ] `/api/realtime/sessions/:id/messages` API가 DB에서 조회 가능 확인

## Affected Functions

수정이 필요한 모든 함수:

| 함수 | 파일 | 저장 호출 |
|------|------|----------|
| `start-demo` API | vite-realtime-sessions-plugin.ts | `saveSessionToDB()` |
| `runRealDiscussion` | vite-realtime-sessions-plugin.ts | `saveMessageToDB()` |
| `runRealConsensus` | vite-realtime-sessions-plugin.ts | `saveMessageToDB()` |
| `runRealParallel` | vite-realtime-sessions-plugin.ts | `saveMessageToDB()` |
| `runDelegation` | vite-realtime-sessions-plugin.ts | `saveMessageToDB()` |
| `runCollaboration` | vite-realtime-sessions-plugin.ts | `saveMessageToDB()` |

## Testing Verification

수정 후 테스트 방법:

```bash
# 1. 새 토론 시작
curl -X POST http://localhost:6260/api/realtime/start-demo \
  -H "Content-Type: application/json" \
  -d '{"topic": "Test Discussion"}'

# 2. DB에서 세션 확인
node -e "
const Database = require('better-sqlite3');
const db = new Database('db/nco.db');
const sessions = db.prepare('SELECT id, topic, message_count FROM DiscussionSession ORDER BY created_at DESC LIMIT 5').all();
console.log(sessions);
"

# 3. 메시지 확인 (토론 진행 중에도 확인 가능해야 함)
node -e "
const Database = require('better-sqlite3');
const db = new Database('db/nco.db');
const msgs = db.prepare('SELECT COUNT(*) as count FROM DiscussionMessage').get();
console.log('Total messages:', msgs.count);
"
```

## Violation Response

이 규칙 위반 시:
1. 즉시 수정
2. 모든 관련 함수 확인
3. 테스트로 검증
4. 코드 리뷰에서 패턴 확인

---

*이 규칙은 2026-01-14 버그 수정 후 재발 방지를 위해 작성됨*
