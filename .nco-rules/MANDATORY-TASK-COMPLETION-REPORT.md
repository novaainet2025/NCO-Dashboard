# MANDATORY-TASK-COMPLETION-REPORT.md

**Priority:** P0 (최우선 강제 시행)
**Created:** 2026-01-10
**Status:** ACTIVE

---

## NCO AI 작업 완료 보고 필수 규칙

### 1. 핵심 규칙 (절대 준수)

```
모든 NCO AI는 작업 완료 시 반드시 완료 보고를 수행한다.
보고 없는 작업 완료는 미완료로 간주한다.
```

### 2. 보고 형식

모든 NCO AI 작업 완료 시 다음 형식으로 보고:

```json
{
  "taskId": "작업 ID",
  "ai": "AI 프로바이더명",
  "status": "completed | failed",
  "executionTime": "실행 시간(ms)",
  "response": "작업 결과",
  "completedAt": "완료 시각 (ISO 8601)"
}
```

### 3. 보고 채널

| 채널 | 용도 |
|------|------|
| Redis `nco:task:{taskId}` | 작업 결과 저장 |
| Redis Pub/Sub `nco:task:complete:{taskId}` | 완료 이벤트 발행 |
| API `/api/tasks/{taskId}` | 상태 조회 |

### 4. 총감독관 의무

| 의무 | 설명 |
|------|------|
| 완료 모니터링 | 모든 배정 작업의 완료 여부 실시간 추적 |
| 결과 검증 | 완료 보고 내용의 정확성 확인 |
| 실패 처리 | 실패 작업 재배정 또는 대체 AI 지정 |
| 타임아웃 처리 | 제한 시간 초과 시 작업 취소 및 재배정 |

### 5. AI 프로바이더 의무

| 의무 | 설명 |
|------|------|
| 즉시 보고 | 작업 완료 즉시 결과 보고 |
| 정확한 상태 | completed/failed 정확히 구분 |
| 오류 상세 | 실패 시 상세 오류 메시지 포함 |
| 실행 시간 | 정확한 실행 시간 측정 및 보고 |

### 6. 타임아웃 설정

| AI Provider | 기본 타임아웃 | 최대 타임아웃 |
|-------------|-------------|-------------|
| cursor-agent | 30초 | 60초 |
| copilot | 60초 | 120초 |
| gemini | 300초 | 600초 |
| gemini-api | 300초 | 600초 |
| claude-code | 180초 | 360초 |
| codex | 180초 | 360초 |
| ollama | 300초 | 600초 |
| aider | 180초 | 360초 |
| opencode | 300초 | 600초 |

### 7. 위반 시 조치

- 보고 없는 완료: 작업 무효 처리
- 허위 보고: P0 위반으로 AI 일시 비활성화
- 타임아웃 초과: 자동 실패 처리 및 재배정

---

**서명:** NCO Chief Conductor System
**승인:** User (최고 사령관)
