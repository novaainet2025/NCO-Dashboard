# 워크플로우 테스트 가이드

## 대화 세션 ↔ Plan ↔ Kanban 워크플로우 검증 방법

### 1. 대화 세션 → Plan 변환 테스트

#### 테스트 시나리오
1. 대시보드에서 대화 세션 생성
2. 여러 메시지 교환 (User + AI)
3. Plan으로 내보내기
4. Plan의 `discussionHistory` 확인

#### 검증 포인트
- ✅ 전체 메시지가 포함되어 있는지
- ✅ User 메시지도 포함되어 있는지
- ✅ 메시지 길이 제한이 없는지
- ✅ 핵심 정보가 누락되지 않았는지

#### 테스트 명령어
```bash
# 1. 대화 세션 생성 (대시보드에서 수동)
# http://localhost:6260/dashboard

# 2. Plan으로 내보내기
# 대시보드 UI에서 "Export to Plan" 클릭

# 3. Plan 확인
curl http://localhost:6260/api/plans/{planId} | jq '.discussionHistory'
```

### 2. Plan → Kanban Task 변환 테스트

#### 테스트 시나리오
1. Plan 생성 및 승인
2. Kanban task 자동 생성 확인
3. Task description에 Plan 정보 포함 확인

#### 검증 포인트
- ✅ Task description에 Plan의 spec, skills, architecture가 포함되어 있는지
- ✅ Task prompt에 discussionHistory가 포함되어 있는지
- ✅ Task metadata에 planId, sourceDiscussionId가 있는지

#### 테스트 명령어
```bash
# 1. Plan 승인 (대시보드에서)
# Plan 페이지에서 "Approve" 클릭

# 2. Kanban task 확인
curl http://localhost:6260/api/tasks?planId={planId} | jq '.[] | {id, title, description, metadata}'

# 3. Task description 확인
curl http://localhost:6260/api/tasks/{taskId} | jq '.description'
```

### 3. Kanban → Plan/Discussion 역방향 동기화 테스트

#### 테스트 시나리오
1. Kanban task 완료
2. Plan의 discussionHistory 업데이트 확인
3. Discussion 세션 업데이트 확인

#### 검증 포인트
- ✅ Plan의 `discussionHistory`에 task 결과가 추가되었는지
- ✅ Plan의 status가 적절히 업데이트되었는지
- ✅ Discussion 세션에 task 업데이트 메시지가 전송되었는지

#### 테스트 명령어
```bash
# 1. Kanban task 완료
curl -X PATCH http://localhost:6260/api/tasks/{taskId} \
  -H "Content-Type: application/json" \
  -d '{"status": "completed", "result": "Task completed successfully"}'

# 2. Plan 업데이트 확인
curl http://localhost:6260/api/plans/{planId} | jq '.discussionHistory'

# 3. Discussion 세션 확인
curl http://localhost:6200/api/collaboration/sessions/{sessionId} | jq '.messages[]'
```

### 4. 실시간 동기화 테스트

#### 테스트 시나리오
1. 두 개의 브라우저에서 동시에 작업
2. 한 쪽에서 변경 시 다른 쪽에 실시간 반영 확인
3. 충돌 발생 시 해결 확인

#### 검증 포인트
- ✅ WebSocket 연결이 정상인지
- ✅ 변경사항이 실시간으로 반영되는지 (< 100ms)
- ✅ 충돌 발생 시 적절히 해결되는지

#### 테스트 명령어
```bash
# 1. WebSocket 연결 확인
curl http://localhost:6201/health

# 2. 실시간 동기화 상태 확인
# 브라우저 콘솔에서:
# window.ncoWebSocket?.readyState === WebSocket.OPEN
```

### 5. 통합 테스트 시나리오

#### 전체 워크플로우 테스트
1. **대화 세션 생성** → 여러 메시지 교환
2. **Plan 내보내기** → Plan 생성 및 승인
3. **Kanban Task 생성** → 자동 생성 확인
4. **Task 실행** → Task 완료
5. **역방향 동기화** → Plan과 Discussion 업데이트 확인

#### 예상 결과
- 모든 단계에서 정보 누락 없음
- 실시간 동기화 정상 작동
- 충돌 없이 순서 보장

### 6. 문제 해결

#### 데이터가 여전히 누락되는 경우
1. `includeMessages: true` 옵션 확인
2. Plan 생성 시 `useAI: true` 옵션 사용
3. 브라우저 콘솔에서 에러 메시지 확인

#### 실시간 동기화가 작동하지 않는 경우
1. WebSocket 연결 상태 확인 (`ws://localhost:6201`)
2. NCO WebSocket 서버 실행 확인
3. `initializeWorkflow()` 호출 확인

#### 충돌이 발생하는 경우
1. Sequential 모드로 전환 (가장 안전)
2. 충돌 해결 로직 확인 (`realtime-sync.ts`)
3. 수동 해결이 필요한 경우 로그 확인

### 7. 성능 벤치마크

#### 측정 항목
- 대화 세션 → Plan 변환 시간
- Plan → Kanban Task 생성 시간
- 실시간 동기화 지연 시간
- 충돌 해결 시간

#### 목표 값
- 변환 시간: < 2초
- 동기화 지연: < 100ms
- 충돌 해결: < 500ms

### 8. 자동화 테스트

#### E2E 테스트 시나리오
```typescript
// tests/e2e/workflow-integration.spec.ts
test('전체 워크플로우 통합 테스트', async ({ page }) => {
  // 1. 대화 세션 생성
  // 2. Plan 내보내기
  // 3. Kanban Task 생성 확인
  // 4. Task 완료
  // 5. 역방향 동기화 확인
});
```

---

**작성일**: 2026-01-14  
**버전**: 1.0.0
