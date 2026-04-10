---
name: NCO API Reference
description: Complete Neural CLI Orchestrator (NCO) API reference for all AI agents
version: 2.0.0
category: nco-core
author: NCO Team
tags: [nco, api, reference, ai-orchestration]
---

# NCO API Reference

Neural CLI Orchestrator (NCO) API - 모든 AI 에이전트를 위한 완전한 API 레퍼런스

## 포트 구성

```
NCO Gateway (REST API)  → http://localhost:6200
NCO WebSocket           → ws://localhost:6201
Dashboard Dev Server    → http://localhost:6260
```

**중요**: IPC-Redis (port 8080)는 사용 금지

---

## Core System APIs

### Health Check
```bash
# 기본 헬스 체크
curl http://localhost:6200/health

# 준비 상태 확인
curl http://localhost:6200/ready

# 상세 헬스 상태
curl http://localhost:6200/health/status

# 알림 목록
curl http://localhost:6200/health/alerts
```

### Service Control
```bash
# 서비스 재시작
curl -X POST http://localhost:6200/health/restart \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"service": "gemini"}'

# AI 스로틀링 설정
curl -X POST http://localhost:6200/health/throttle/gemini \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"rateLimit": 10, "duration": 60}'

# AI 스로틀링 해제
curl -X DELETE http://localhost:6200/health/throttle/gemini \
  -H "Authorization: Bearer $TOKEN"
```

---

## Chat System APIs

### AI 목록 조회
```bash
curl http://localhost:6200/api/chat/ais
```

Response:
```json
{
  "success": true,
  "ais": [
    {"id": "gemini", "name": "Gemini", "status": "online"},
    {"id": "codex", "name": "Codex", "status": "online"},
    {"id": "ollama", "name": "Ollama", "status": "online"},
    {"id": "claude-code", "name": "Claude Code", "status": "online"},
    {"id": "copilot", "name": "Copilot", "status": "online"},
    {"id": "cursor-agent", "name": "Cursor Agent", "status": "online"}
  ]
}
```

### 단일 메시지 전송
```bash
curl -X POST http://localhost:6200/api/chat/messages \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "message": "Hello, analyze this code",
    "ai": "gemini",
    "workspace": "default"
  }'
```

### 병렬 메시지 (다중 AI)
```bash
curl -X POST http://localhost:6200/api/chat/parallel \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "message": "Review this architecture",
    "ais": ["gemini", "codex", "ollama"],
    "timeout": 60000
  }'
```

### 브로드캐스트 (모든 AI)
```bash
curl -X POST http://localhost:6200/api/chat/broadcast \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "message": "What is the best approach for this problem?",
    "timeout": 60000
  }'
```

### 토론 모드
```bash
# 토론 시작
curl -X POST http://localhost:6200/api/chat/discussion \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "topic": "Best database for this use case",
    "participants": ["gemini", "codex", "ollama"],
    "rounds": 3
  }'

# 토론 상태 조회
curl http://localhost:6200/api/chat/discussion/{discussionId}
```

### 합의 모드
```bash
# 합의 시작
curl -X POST http://localhost:6200/api/chat/consensus \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "topic": "Should we use microservices?",
    "participants": ["gemini", "codex", "ollama"]
  }'

# 합의 상태 조회
curl http://localhost:6200/api/chat/consensus/{consensusId}
```

### SSE 스트리밍
```bash
curl -N http://localhost:6200/api/chat/stream?workspace=default
```

### 태스크 취소
```bash
curl -X POST http://localhost:6200/api/chat/tasks/{taskId}/cancel
```

---

## AI Daemon APIs

### 데몬 목록
```bash
curl http://localhost:6200/api/daemons
```

### 데몬 상태 조회
```bash
curl http://localhost:6200/api/daemons/gemini/status
```

### 데몬 제어
```bash
# 데몬 시작
curl -X POST http://localhost:6200/api/daemons/gemini/start \
  -H "Authorization: Bearer $TOKEN"

# 데몬 중지
curl -X POST http://localhost:6200/api/daemons/gemini/stop \
  -H "Authorization: Bearer $TOKEN"

# 데몬 재시작
curl -X POST http://localhost:6200/api/daemons/gemini/restart \
  -H "Authorization: Bearer $TOKEN"
```

---

## Task Master APIs

### 태스크 목록
```bash
curl http://localhost:6200/api/task-master/tasks
```

### 태스크 생성
```bash
curl -X POST http://localhost:6200/api/task-master/tasks \
  -H "Content-Type: application/json" \
  -d '{
    "title": "Code Review",
    "description": "Review authentication module",
    "priority": "high",
    "assignee": "gemini"
  }'
```

### 태스크 상태 업데이트
```bash
curl -X PATCH http://localhost:6200/api/task-master/tasks/{taskId}/status \
  -H "Content-Type: application/json" \
  -d '{"status": "completed"}'
```

### 태스크 위임
```bash
curl -X POST http://localhost:6200/api/task-master/tasks/{taskId}/delegate \
  -H "Content-Type: application/json" \
  -d '{"targetAi": "codex", "reason": "Better suited for code generation"}'
```

---

## Persona APIs

### 페르소나 목록
```bash
curl http://localhost:6200/api/personas
```

### 페르소나 생성
```bash
curl -X POST http://localhost:6200/api/personas \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Security Expert",
    "description": "Specialized in security analysis",
    "systemPrompt": "You are a security expert...",
    "targetAi": "gemini"
  }'
```

### 페르소나 수정
```bash
curl -X PUT http://localhost:6200/api/personas/{personaId} \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"name": "Updated Name"}'
```

### 페르소나 삭제
```bash
curl -X DELETE http://localhost:6200/api/personas/{personaId} \
  -H "Authorization: Bearer $TOKEN"
```

---

## Skills APIs

### 스킬 목록
```bash
curl http://localhost:6200/api/skills
```

### 스킬 검색
```bash
curl "http://localhost:6200/api/skills/search/realtime?q=python"
```

### 스킬 조회
```bash
curl http://localhost:6200/api/skills/python-best-practices
curl http://localhost:6200/api/skills/python-best-practices/content
```

### 스킬 생성
```bash
curl -X POST http://localhost:6200/api/skills \
  -H "Content-Type: application/json" \
  -d '{
    "name": "my-skill",
    "content": "# My Skill\n\nSkill content here..."
  }'
```

### 마켓플레이스 설치
```bash
curl -X POST http://localhost:6200/api/skills/marketplace/install \
  -H "Content-Type: application/json" \
  -d '{"skillName": "example-skill", "source": "npm"}'
```

---

## File Tree APIs

### 파일 트리 조회
```bash
curl "http://localhost:6200/api/file-tree/tree?workspace=NCO-Dashboard&path=/src"
```

### 파일 읽기
```bash
curl "http://localhost:6200/api/file-tree/file?workspace=NCO-Dashboard&path=/src/App.tsx"
```

### 파일 저장
```bash
curl -X POST http://localhost:6200/api/file-tree/file \
  -H "Content-Type: application/json" \
  -d '{
    "workspace": "NCO-Dashboard",
    "path": "/src/test.ts",
    "content": "console.log(\"test\");"
  }'
```

### 새 파일/폴더 생성
```bash
# 새 파일
curl -X POST http://localhost:6200/api/file-tree/new-file \
  -H "Content-Type: application/json" \
  -d '{"workspace": "NCO-Dashboard", "path": "/src/new-file.ts"}'

# 새 폴더
curl -X POST http://localhost:6200/api/file-tree/new-folder \
  -H "Content-Type: application/json" \
  -d '{"workspace": "NCO-Dashboard", "path": "/src/new-folder"}'
```

### 이름 변경
```bash
curl -X PUT http://localhost:6200/api/file-tree/rename \
  -H "Content-Type: application/json" \
  -d '{
    "workspace": "NCO-Dashboard",
    "oldPath": "/src/old.ts",
    "newPath": "/src/new.ts"
  }'
```

### 삭제
```bash
curl -X DELETE "http://localhost:6200/api/file-tree/delete?workspace=NCO-Dashboard&path=/src/test.ts"
```

---

## Monitoring APIs

### 모니터 상태
```bash
curl http://localhost:6200/api/monitor/status
```

### 이벤트 목록
```bash
curl "http://localhost:6200/api/monitor/events?limit=50"
```

### 활동 로그
```bash
curl "http://localhost:6200/api/monitor/activities?limit=100"
```

### 큐 상태
```bash
curl http://localhost:6200/api/monitor/queues
```

### SSE 스트림
```bash
curl -N http://localhost:6200/api/monitor/stream
curl -N http://localhost:6200/api/events
```

---

## Collaboration APIs

### 협업 세션 목록
```bash
curl http://localhost:6200/api/collaboration/sessions
```

### 협업 세션 생성
```bash
curl -X POST http://localhost:6200/api/collaboration/sessions \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Code Review Session",
    "participants": ["gemini", "codex"],
    "mode": "discussion"
  }'
```

### 메시지 전송
```bash
curl -X POST http://localhost:6200/api/collaboration/message \
  -H "Content-Type: application/json" \
  -d '{
    "from": "gemini",
    "to": "codex",
    "content": "Please review this function"
  }'
```

### 태스크 위임
```bash
curl -X POST http://localhost:6200/api/collaboration/delegate \
  -H "Content-Type: application/json" \
  -d '{
    "taskId": "task-123",
    "from": "gemini",
    "to": "codex",
    "reason": "Better suited for implementation"
  }'
```

---

## Automation APIs (Puppeteer)

### 세션 생성
```bash
curl -X POST http://localhost:6200/api/automation/sessions \
  -H "Content-Type: application/json" \
  -d '{"preset": "default", "headless": true}'
```

### 네비게이션
```bash
curl -X POST http://localhost:6200/api/automation/sessions/{sessionId}/navigate \
  -H "Content-Type: application/json" \
  -d '{"url": "https://example.com"}'
```

### 액션 실행
```bash
curl -X POST http://localhost:6200/api/automation/sessions/{sessionId}/action \
  -H "Content-Type: application/json" \
  -d '{
    "type": "click",
    "selector": "#submit-button"
  }'
```

### 스크린샷
```bash
curl http://localhost:6200/api/automation/sessions/{sessionId}/screenshot
```

---

## AI Providers

NCO는 6개의 AI 프로바이더를 지원합니다:

| Provider | ID | Description |
|----------|-----|-------------|
| Gemini | `gemini` | Google Gemini AI |
| Codex | `codex` | OpenAI Codex |
| Ollama | `ollama` | Local LLM via Ollama |
| Claude Code | `claude-code` | Anthropic Claude |
| Copilot | `copilot` | GitHub Copilot |
| Cursor Agent | `cursor-agent` | Cursor AI Agent |

---

## Error Handling

### 공통 에러 형식
```json
{
  "success": false,
  "error": "Error message",
  "code": "ERROR_CODE",
  "details": {}
}
```

### HTTP 상태 코드
| Code | Description |
|------|-------------|
| 200 | 성공 |
| 400 | 잘못된 요청 |
| 401 | 인증 필요 |
| 403 | 권한 없음 |
| 404 | 리소스 없음 |
| 429 | Rate Limit 초과 |
| 500 | 서버 오류 |

---

## Rate Limiting

### Rate Limit 패턴
```
quota_exceeded     → 10분 대기
resource_exhausted → 1분 대기
429                → 1분 대기
default            → 5분 대기
```

### Rate Limit 헤더
```
X-RateLimit-Limit: 100
X-RateLimit-Remaining: 95
X-RateLimit-Reset: 1234567890
```

---

## WebSocket Events

### 연결
```javascript
const ws = new WebSocket('ws://localhost:6201/nco-ws');
```

### 이벤트 타입
| Event | Description |
|-------|-------------|
| `task:started` | 태스크 시작 |
| `task:progress` | 태스크 진행 |
| `task:completed` | 태스크 완료 |
| `task:failed` | 태스크 실패 |
| `daemon:status` | 데몬 상태 변경 |
| `chat:message` | 새 메시지 |
| `rate:limit` | Rate Limit 알림 |

---

## 사용 예시

### 모든 AI에 코드 리뷰 요청
```bash
curl -X POST http://localhost:6200/api/chat/broadcast \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "message": "Review the following code for security issues:\n\nfunction login(user, pass) {\n  return db.query(`SELECT * FROM users WHERE name=${user} AND pass=${pass}`);\n}",
    "timeout": 60000
  }'
```

### 태스크 생성 및 위임
```bash
# 태스크 생성
TASK_ID=$(curl -s -X POST http://localhost:6200/api/task-master/tasks \
  -H "Content-Type: application/json" \
  -d '{"title": "Implement Auth", "assignee": "gemini"}' | jq -r '.taskId')

# 태스크 위임
curl -X POST http://localhost:6200/api/task-master/tasks/$TASK_ID/delegate \
  -H "Content-Type: application/json" \
  -d '{"targetAi": "codex"}'
```

---

**Last Updated**: 2025-12-09
**Version**: 2.0.0
