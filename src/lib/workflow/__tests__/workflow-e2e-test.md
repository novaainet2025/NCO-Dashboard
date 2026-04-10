# 워크플로우 E2E 테스트 시나리오

## 테스트 목표

대화 세션 ↔ Plan ↔ Kanban 전체 워크플로우가 정보 누락 없이 정상 작동하는지 검증

## 테스트 시나리오 1: 대화 세션 → Plan 변환

### 준비
1. 대시보드에서 대화 세션 생성
2. 여러 메시지 교환 (User + AI)

### 실행
1. Plan으로 내보내기
2. Plan 생성 확인

### 검증
- [ ] Plan의 `discussionHistory`에 전체 메시지 포함 확인
- [ ] User 메시지 포함 확인
- [ ] 메시지 길이 제한 없음 확인
- [ ] 핵심 정보 누락 없음 확인

### 검증 명령어
```bash
# Plan 조회
curl http://localhost:6260/api/plans/{planId} | jq '.discussionHistory'

# 메시지 개수 확인
curl http://localhost:6260/api/plans/{planId} | jq '.discussionHistory | split("---") | length'
```

## 테스트 시나리오 2: Plan → Kanban Task 변환

### 준비
1. Plan 생성 완료
2. Plan 승인 준비

### 실행
1. Plan 승인
2. Kanban Task 자동 생성 확인

### 검증
- [ ] Task description에 Plan의 spec 포함 확인
- [ ] Task description에 Plan의 skills 포함 확인
- [ ] Task description에 Plan의 architecture 포함 확인
- [ ] Task prompt에 discussionHistory 포함 확인
- [ ] Task metadata에 planId, sourceDiscussionId 포함 확인

### 검증 명령어
```bash
# Task 조회
curl http://localhost:6260/api/tasks?planId={planId} | jq '.[] | {id, title, description, metadata}'

# Task description 확인
curl http://localhost:6260/api/tasks/{taskId} | jq '.description'
```

## 테스트 시나리오 3: Kanban → Plan/Discussion 역방향 동기화

### 준비
1. Kanban Task 생성 완료
2. Task 실행 준비

### 실행
1. Kanban Task 완료
2. Plan 업데이트 확인
3. Discussion 세션 업데이트 확인

### 검증
- [ ] Plan의 `discussionHistory`에 task 결과 추가 확인
- [ ] Plan의 status 업데이트 확인
- [ ] Discussion 세션에 task 업데이트 메시지 확인

### 검증 명령어
```bash
# Task 완료
curl -X PATCH http://localhost:6260/api/tasks/{taskId} \
  -H "Content-Type: application/json" \
  -d '{"status": "completed", "result": "Task completed successfully"}'

# Plan 업데이트 확인
curl http://localhost:6260/api/plans/{planId} | jq '.discussionHistory'

# Discussion 세션 확인
curl http://localhost:6200/api/collaboration/sessions/{sessionId} | jq '.messages[]'
```

## 테스트 시나리오 4: 실시간 동기화

### 준비
1. 두 개의 브라우저 열기
2. 동일한 세션/Plan 확인

### 실행
1. 한 브라우저에서 변경
2. 다른 브라우저에서 실시간 반영 확인

### 검증
- [ ] WebSocket 연결 확인
- [ ] 변경사항 실시간 반영 확인 (< 100ms)
- [ ] 충돌 발생 시 적절히 해결 확인

### 검증 방법
```javascript
// 브라우저 콘솔에서
window.ncoWebSocket?.readyState === WebSocket.OPEN
```

## 통합 테스트 체크리스트

### 전체 워크플로우
- [ ] 대화 세션 생성 → Plan 내보내기 → Plan 승인 → Kanban Task 생성 → Task 완료 → Plan/Discussion 업데이트

### 데이터 보존률
- [ ] 대화 세션 → Plan: 100% (전체 메시지 보존)
- [ ] Plan → Kanban Task: 95%+ (Plan 정보 포함)

### 동기화 지연
- [ ] 실시간 동기화: < 100ms
- [ ] 역방향 동기화: < 500ms

### 충돌 방지
- [ ] Sequential 모드: 충돌 0%
- [ ] Parallel 모드: 충돌 감지 및 해결

## 문제 발생 시

1. 브라우저 콘솔에서 에러 확인
2. API 응답 확인
3. 로그 분석
4. `docs/WORKFLOW-TESTING-GUIDE.md` 참조
