# NCO AI 사용 가이드

**Version:** 1.0.0
**Updated:** 2026-01-10

---

## 핵심 원칙: Chief Conductor 아키텍처

```
┌─────────────────────────────────────────────────────────────┐
│              CHIEF CONDUCTOR (Claude Code)                  │
│  ✅ 감독 (Supervise) | ✅ 감시 (Monitor)                    │
│  ✅ 분배 (Dispatch)  | ✅ 지휘 (Command)                    │
│  ✅ 검증 (Verify)    | ✅ 규칙관리 (Govern)                 │
├─────────────────────────────────────────────────────────────┤
│                    ❌ 직접 작업 금지 ❌                      │
│      (실제 작업은 반드시 NCO AI에게 위임)                   │
├─────────────────────────────────────────────────────────────┤
│                         ↓ DISPATCH                          │
├─────────────────────────────────────────────────────────────┤
│  NCO AI Workers: gemini | ollama | codex | copilot | aider  │
│                  cursor-agent | opencode | gemini-api       │
│  Role: 실제 작업 수행 (Actual Work Execution)               │
└─────────────────────────────────────────────────────────────┘
```

---

## NCO AI 협업 명령어

### 1. `/nco-parallel` - 병렬 실행
여러 AI에게 동시에 작업을 배정합니다.

```bash
# 사용법
/nco-parallel gemini ollama "코드 리뷰해주세요"

# API 직접 호출
curl -X POST http://localhost:6200/api/parallel \
  -H "Content-Type: application/json" \
  -d '{
    "providers": ["gemini", "ollama", "codex"],
    "message": "작업 내용",
    "workspaceId": "nco-dashboard"
  }'
```

### 2. `/nco-discussion` - 토론 모드 (권장)
실시간 WebSocket 스트리밍으로 여러 AI가 턴을 나눠 토론합니다.

```bash
# 사용법
/nco-discussion "아키텍처 설계에 대해 토론해주세요"

# 장점
- 실시간 스트리밍 (WebSocket)
- 자연스러운 턴 기반 대화
- 실시간 감정/주제 분석
```

### 3. `/nco-consensus` - 합의 모드
여러 AI가 합의에 도달할 때까지 토론합니다.

```bash
# 사용법
/nco-consensus "버그의 근본 원인을 찾아주세요"
```

### 4. `/nco-task` - 단일 AI 작업
특정 AI에게 작업을 배정합니다.

```bash
# 사용법
/nco-task gemini "테스트 코드 작성해주세요"

# API 직접 호출
curl -X POST http://localhost:6200/api/task \
  -H "Content-Type: application/json" \
  -d '{
    "ai": "gemini",
    "message": "작업 내용",
    "workspace": "nco-dashboard"
  }'
```

---

## 대시보드 AI 상태 표시

### 상태 표시 (AIStatusBar)

| 상태 | 표시 | 설명 |
|------|------|------|
| 🟢 Available | 녹색 점 | AI 사용 가능 |
| 🔵 Working | 파란색 스피너 + "작업중" | AI가 작업 수행 중 |
| 🟡 Limited | 노란색 + 쿨다운 시간 | Rate limit 적용됨 |

### 실시간 진행상황
- **작업 개수**: 현재 활성 작업 수 표시
- **애니메이션**: 작업 중인 AI는 pulse 애니메이션
- **자동 새로고침**: 3초마다 상태 갱신

---

## AI 선택 기준

| 작업 유형 | 추천 AI | 이유 |
|----------|---------|------|
| 코드 리뷰 | `claude-code` | 최고 품질 분석 |
| 코드 생성 | `gemini` | 빠른 속도 |
| 버그 수정 | `claude-code` | 깊은 이해력 |
| 리팩토링 | `aider` | 코드 편집 전문 |
| 문서 작성 | `gemini` | 빠른 생성 |
| 복잡한 추론 | `claude-code` | 논리적 분석 |

---

## API 엔드포인트

| 엔드포인트 | 메서드 | 용도 |
|-----------|--------|------|
| `/api/task` | POST | 단일 AI 작업 배정 |
| `/api/parallel` | POST | 병렬 작업 배정 |
| `/api/daemons` | GET | AI 데몬 상태 조회 |
| `/api/tasks/{id}` | GET | 작업 상태 조회 |
| `/api/health` | GET | 시스템 상태 |

---

## 대기 AI 활용 규칙

```
대기 AI가 20% 이상일 때 → 무조건 새 업무 배정
대기 AI가 50% 이상일 때 → 병렬 작업 다수 배정
대기 AI가 80% 이상일 때 → 전체 AI 활용 작업 계획
```

### 상태 확인
```bash
curl http://localhost:6200/api/daemons | jq '.daemons[] | {id, tasks}'
```

---

## 주의사항

### ❌ 금지 사항
- Claude Code가 직접 코드 수정 (NCO AI에게 위임해야 함)
- haiku 서브에이전트를 실제 NCO AI로 보고
- 확인하지 않은 작업 결과 보고

### ✅ 권장 사항
- 복잡한 작업은 `/nco-discussion` 또는 `/nco-parallel` 사용
- 작업 완료 후 검증 필수
- 작업 출처 명시 (예: "Gemini via NCO API")

---

## 문제 해결

### 작업이 안 보일 때
1. NCO 백엔드 상태 확인: `curl http://localhost:6200/health`
2. 데몬 상태 확인: `curl http://localhost:6200/api/daemons`
3. 대시보드 새로고침

### Rate Limit 발생 시
- 다른 AI로 전환 (예: gemini → ollama)
- 쿨다운 시간 대기 (보통 1-10분)
- `/nco-parallel`로 여러 AI 동시 사용

---

**참조 문서:**
- `.nco-rules/MANDATORY-CHIEF-CONDUCTOR-AUTO-DISPATCH.md`
- `.nco-rules/MANDATORY-AI-COLLABORATION-RULES.md`
- `.nco-rules/AI-SELECTION-CRITERIA.md`
