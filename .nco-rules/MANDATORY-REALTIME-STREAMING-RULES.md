# MANDATORY-REALTIME-STREAMING-RULES.md

**Priority:** P0 (최우선 강제 시행)
**Created:** 2026-01-10
**Status:** ACTIVE

---

## NCO AI 실시간 스트리밍 통신 규칙

### 1. 핵심 규칙 (절대 준수)

```
모든 NCO AI 작업과 소통은 실시간 스트리밍(WebSocket)으로 진행한다.
Polling 모드는 WebSocket 실패 시 폴백으로만 사용한다.
```

### 2. 통신 모드 우선순위

| 우선순위 | 모드 | 엔드포인트 | 용도 |
|----------|------|-----------|------|
| 1 (Primary) | WebSocket | `ws://localhost:6201` | 실시간 스트리밍 |
| 2 (Secondary) | SSE | `/api/stream/*` | 단방향 스트리밍 |
| 3 (Fallback) | Polling | `/api/tasks/*` | 장애 시 폴백 |

### 3. 고아 작업(Orphan Task) 방지 규칙

| 규칙 | 설명 | 조치 |
|------|------|------|
| 세션 생명주기 | 모든 WebSocket 세션은 최대 30분 | 30분 초과 시 자동 종료 |
| 하트비트 | 30초마다 ping/pong 교환 | 60초 무응답 시 연결 해제 |
| 세션 추적 | Redis `nco:session:{id}` 키로 추적 | 비정상 종료 시 자동 정리 |
| 재연결 | 동일 sessionId로 3회까지 재연결 허용 | 3회 초과 시 새 세션 생성 |

**고아 세션 정리 스케줄:**
```
매 5분: 60초 이상 무응답 세션 정리
매 30분: 30분 초과 세션 강제 종료
매 1시간: Redis 고아 키 정리
```

### 4. 타임아웃 규칙

| AI Provider | WebSocket 타임아웃 | 응답 시작 타임아웃 | 전체 타임아웃 |
|-------------|-------------------|-------------------|--------------|
| gemini | 30초 | 10초 | 120초 |
| gemini-api | 30초 | 10초 | 120초 |
| claude-code | 60초 | 15초 | 300초 |
| ollama | 60초 | 30초 | 600초 |
| copilot | 30초 | 10초 | 180초 |
| cursor-agent | 30초 | 10초 | 180초 |
| aider | 60초 | 15초 | 300초 |
| codex | 60초 | 15초 | 300초 |
| opencode | 60초 | 20초 | 600초 |

**타임아웃 처리:**
```
1. 응답 시작 타임아웃 초과 → 재시도 (최대 2회)
2. 전체 타임아웃 초과 → 작업 실패 처리 + 다른 AI로 폴백
3. WebSocket 타임아웃 → 연결 재설정 후 재시도
```

### 5. 중복 작업 방지 규칙

| 규칙 | 구현 방법 | 검증 |
|------|----------|------|
| 프롬프트 해시 | SHA256(prompt + ai + timestamp/60) | 1분 내 동일 요청 차단 |
| 작업 ID 유니크 | UUID v4 사용 | Redis SET NX로 중복 체크 |
| 세션 단일성 | 동일 주제 + AI = 1 세션 | Redis SETNX로 보장 |
| 대기열 중복 | BullMQ jobId로 중복 방지 | 동일 jobId 재등록 거부 |

**중복 체크 플로우:**
```
1. 요청 수신
2. 프롬프트 해시 생성: SHA256(prompt + ai + Math.floor(Date.now()/60000))
3. Redis SETNX "nco:dedup:{hash}" "1" EX 60
4. 성공 → 작업 진행
5. 실패 → "중복 요청" 응답 반환
```

### 6. 실시간 세션 관리

#### 세션 상태
```typescript
enum SessionState {
  CREATED = 'created',      // 생성됨
  CONNECTING = 'connecting', // 연결 중
  ACTIVE = 'active',        // 활성 (스트리밍 중)
  PAUSED = 'paused',        // 일시정지
  CLOSING = 'closing',      // 종료 중
  CLOSED = 'closed',        // 종료됨
  ERROR = 'error'           // 오류
}
```

#### 세션 생명주기 관리
```json
{
  "sessionId": "uuid",
  "state": "active",
  "participants": ["gemini", "ollama"],
  "createdAt": "ISO8601",
  "lastActivityAt": "ISO8601",
  "heartbeatCount": 0,
  "reconnectCount": 0,
  "metadata": {}
}
```

### 7. 메시지 프로토콜

#### Client → Server
```json
{
  "type": "message|heartbeat|interrupt|leave",
  "sessionId": "uuid",
  "payload": {},
  "timestamp": "ISO8601"
}
```

#### Server → Client
```json
{
  "type": "token|message|status|error|heartbeat_ack",
  "sessionId": "uuid",
  "ai": "provider",
  "payload": {},
  "timestamp": "ISO8601"
}
```

### 8. 스트리밍 토큰 처리

| 이벤트 | 설명 | 클라이언트 처리 |
|--------|------|----------------|
| `token` | 단일 토큰 | 버퍼에 추가 + 렌더링 |
| `chunk` | 토큰 묶음 | 버퍼에 일괄 추가 |
| `thinking` | AI 사고 중 | 로딩 표시 |
| `complete` | 응답 완료 | 버퍼 플러시 + 완료 처리 |
| `error` | 오류 발생 | 오류 표시 + 재시도 옵션 |

### 9. 폴백 규칙

**WebSocket 실패 시:**
```
1차 시도: 같은 서버 재연결 (3초 대기)
2차 시도: 같은 서버 재연결 (10초 대기)
3차 시도: Polling 모드로 전환
```

**Polling 전환 시 필수 조건:**
- 원본 요청 정보 보존
- 사용자에게 모드 전환 알림
- 응답 완료 후 WebSocket 재시도

### 10. 모니터링 및 알림

| 메트릭 | 임계값 | 알림 |
|--------|--------|------|
| WebSocket 연결 실패율 | > 10% | 경고 |
| 평균 응답 시작 시간 | > 5초 | 경고 |
| 고아 세션 수 | > 10개 | 주의 |
| 중복 요청 차단율 | > 20% | 경고 |
| 타임아웃 발생률 | > 5% | 경고 |

### 11. 총감독관 실시간 모니터링 의무

| 의무 | 주기 | 조치 |
|------|------|------|
| 활성 세션 확인 | 1분 | 비정상 세션 종료 |
| 고아 작업 정리 | 5분 | 자동 정리 실행 |
| 스트리밍 상태 점검 | 실시간 | 문제 발생 시 폴백 |
| 중복 요청 모니터링 | 실시간 | 패턴 분석 및 차단 |

### 12. 위반 시 조치

| 위반 사항 | 조치 |
|----------|------|
| 폴링 우선 사용 | 경고 + 모드 강제 전환 |
| 고아 세션 방치 | 자동 정리 + 로그 기록 |
| 타임아웃 무시 | 작업 강제 종료 |
| 중복 작업 허용 | 후속 작업 취소 |
| 하트비트 미구현 | 연결 해제 경고 |

---

## 구현 상태 및 테스트 결과

### 구현 완료 항목 (2026-01-10)

| 기능 | 상태 | 테스트 결과 |
|------|------|------------|
| 실시간 WebSocket 세션 | ✅ 구현 | 정상 작동 |
| 중복 요청 방지 (SHA256) | ✅ 구현 | HTTP 409 반환 확인 |
| 세션 자동 관리 | ✅ 구현 | 재시작 시 정리 확인 |
| Polling 폴백 | ✅ 구현 | 자동 전환 확인 |

### 테스트 로그

```
=== 중복 방지 테스트 ===
1차 요청: HTTP 200 - taskId: c7d40a1f
2차 요청: HTTP 409 - "동일한 요청이 1분 내에 이미 처리되었습니다."
로그: [API] Duplicate request blocked: 9de680b8d2e564c9
```

### 코드 변경 내역

1. `/opt/neural-cli-orchestrator/src/realtime/index.js`
   - ESM require → import 수정

2. `/opt/neural-cli-orchestrator/src/api-gateway.js`
   - `createHash` import 추가
   - 중복 체크 로직 추가 (라인 811-828)

---

**서명:** NCO Chief Conductor System
**승인:** User (최고 사령관)
**테스트 완료:** 2026-01-10 07:08 KST
