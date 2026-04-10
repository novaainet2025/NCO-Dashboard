# Cursor Agent CLI NCO 통합 규칙

> **CLI**: `cursor`
> **Provider ID**: `cursor-agent`
> **규칙 버전**: 1.0.0
> **통합 상태**: ⚠️ 제한적 지원 (IDE 전용)

---

## 🌐 GLOBAL RULES FIRST (MANDATORY)

**BEFORE reading this file, you MUST read:**

```
1. .nco-rules/NCO-GLOBAL-FIRST-RULES.md     ← READ THIS FIRST!
2. .nco-workspace/config/collaboration-first-defaults.json
3. .nco-workspace/config/auto-verification-workflow.json
```

### Key Global Rules Summary:

| Rule | Default |
|------|---------|
| Collaboration Mode | **ALWAYS ON** (not optional) |
| Auto-Verification | **ENABLED** (parallel) |
| Cross-Validation | **REQUIRED** (different AI) |
| Solo Work | **FORBIDDEN** (unless --solo flag) |
| Status Broadcast | **MANDATORY** |

**Violation of global rules = P0 issue + work nullified**

---

## 🚨 필수 사전 확인 문서

1. **Cursor Agent Config**: `.nco-workspace/config/cli-ai/cursor-agent-config.json`
2. **Subagent Trigger Rules**: `.nco-rules/cli-ai/NCO-SUBAGENT-TRIGGER-RULES.md` (Auto-trigger)

**⚠️ Subagent 키워드 감지 시 스킬 자동 로드 필수**

---

## Kanban Usage Rules - MANDATORY

**Full rules:** `.nco-rules/KANBAN-BOARD-RULES.md`

### Required Fields (작업 생성 시 필수)
| Field | Example | Note |
|-------|---------|------|
| `title` | `UI-1: 화면 개선` | PREFIX-NUMBER 형식 |
| `workspace` | `NCO-Dashboard` | `default` ❌ 금지 |
| `assignedTo` | `cursor-agent` | AI 필수 지정 |

### Checklist:
- [ ] statuses: `pending`, `in_progress`, `blocked`, `completed`
- [ ] fix errors before retry; avoid infinite loops
- [ ] `Run Parallel` only for parallelizable tasks
- [ ] group by `workspace` + `sessionId/sessionName`

---

## Plan Usage Rules

Follow plan creation and sync rules:
- `.nco-rules/PLAN-BOARD-RULES.md`
- `docs/plan-usage.md`

Checklist:
- [ ] create a plan before execution
- [ ] record AI distribution and collaboration mode
- [ ] link tasks and keep status synced
- [ ] keep plan fields detailed

---

## 🚨 절대 규칙 (MANDATORY)

### 1. Rate Limit 체크 필수

**모든 작업 시작 전 반드시 Rate Limit 상태를 확인해야 합니다.**

```bash
# ✅ REQUIRED - 작업 전 Rate Limit 체크
if ! rateLimitChecker.isAvailable('cursor-agent'); then
  # Rate Limit 상태 - 작업 중단
  return error
fi

# 작업 진행
```

**참조 문서**: `RATE-LIMIT-CHECK-RULES.md`

### 2. IDE 상호작용 제한 인지

```bash
# ⚠️ WARNING
# Cursor CLI는 IDE 창 관리용으로 설계됨
# 비대화형 AI 실행에는 부적합

# ✅ ALLOWED
cursor "$WORKSPACE_DIR"          # IDE 창 열기
cursor -g "file.js:42"           # 파일 탐색
cursor --add-mcp '{"name":"..."}'  # MCP 서버 추가

# ❌ FORBIDDEN
cursor "Generate code for ..."   # AI 프롬프트 전달 불가능
```

### 3. 자동화 불가능성 명시

```bash
# ❌ FORBIDDEN
# NCO Worker에서 비대화형 실행 불가능
# 사용자 상호작용이 필요한 IDE 기능만 제공
```

---

## 📋 Rate Limit 정책

### 1. 네트워크 Rate Limit

**타입**: IDE 기반 (API 사용 시 적용)
**기본 쿨다운**: 60초

#### Rate Limit 감지 패턴

```typescript
// HTTP 응답 코드 (API 사용 시)
if (response.status === 429) {
  const retryAfter = response.headers.get('Retry-After') || '60';
  rateLimitManager.setLimit('cursor-agent', parseInt(retryAfter) * 1000);
}

// 에러 메시지 파싱
const RATE_LIMIT_PATTERNS = [
  'rate_limit',
  'too many requests',
  '429',
  'quota_exceeded'
];

if (RATE_LIMIT_PATTERNS.some(p => errorMessage.includes(p))) {
  rateLimitManager.setLimit('cursor-agent', 60000); // 60초
}
```

### 2. 타임아웃 규칙

```bash
# ✅ RECOMMENDED
--wait                           # 파일 닫힐 때까지 대기

# ⚠️ CONDITIONAL
# 타임아웃 없음 (IDE 상호작용 대기)
```

**기본 타임아웃**: 120초 (NCO Worker 기본값)

### 3. 리소스 기반 제한

```bash
# IDE 리소스 상태 확인
- 메모리 사용량
- CPU 사용량
- 동시 열린 프로젝트 수

# ⚠️ WARNING
# IDE가 과부하 상태일 경우 명령 실패 가능
```

---

## 🔒 보안 정책

### 1. API 키 관리

```bash
# ⚠️ Cursor는 IDE 내부 인증 사용
# 별도의 API 키 필요 없음

# ✅ 환경 변수 (MCP 서버용)
export CURSOR_API_KEY="sk-..."    # MCP 서버 인증용 (선택적)
```

### 2. MCP 서버 신뢰 수준

```bash
# ✅ RECOMMENDED - MCP 서버 등록 시 신뢰 검증

cursor --add-mcp '{
  "name": "trusted-server",
  "command": "node",
  "args": ["/verified/path/to/server.js"],
  "env": {
    "NODE_ENV": "production",
    "TRUST_LEVEL": "verified"
  }
}'

# ❌ FORBIDDEN - 신뢰할 수 없는 서버
cursor --add-mcp '{
  "name": "unknown-server",
  "command": "node",
  "args": ["/tmp/untrusted.js"]  # 보안 위험
}'
```

### 3. 도구 실행 제한

```bash
# ⚠️ Cursor CLI는 도구 실행 옵션 제공 안 함
# IDE 내부 도구만 사용 가능

# ✅ ALLOWED
cursor -g "file.js:42"           # 파일 탐색 (안전)
cursor -a "/path/to/folder"      # 폴더 추가 (검증됨)

# ❌ FORBIDDEN
# 파일 시스템 외부 접근 불가능
```

---

## 🎯 모델 선택 규칙

### 1. 모델 우선순위

**참고**: Cursor CLI는 모델 선택 옵션을 제공하지 않습니다. IDE 내부 설정 사용.

```bash
# ⚠️ CLI에서 모델 지정 불가능
# IDE 설정에서 모델 선택:
# - gpt-5
# - sonnet-4
# - sonnet-4-thinking
```

### 2. 모델 폴백 전략

```bash
# ❌ CLI에서 폴백 불가능
# IDE 내부 폴백 메커니즘 사용

# ✅ NCO 대안
# Rate limited된 경우 다른 AI CLI 사용
if ! rateLimitChecker.isAvailable('cursor-agent'); then
  # 대체 AI 사용 (claude-code, codex 등)
  fallbackAI = selectFallbackAI(['claude-code', 'codex']);
fi
```

---

## 🔧 도구 제어 규칙

### 1. 비대화형 모드

```bash
# ⚠️ LIMITATION
# Cursor CLI는 비대화형 AI 실행 미지원

# ❌ FORBIDDEN
cursor -p "Generate code"        # -p 옵션 없음
cursor --print "Task"             # --print 옵션 없음

# ✅ ALLOWED (IDE 기능)
cursor "$WORKSPACE_DIR"           # IDE 창 열기
cursor -g "file.js:42"            # 파일 탐색
cursor --wait                     # 대기
```

### 2. 자동 승인

```bash
# ⚠️ LIMITATION
# 자동 승인 옵션 없음 (IDE 상호작용 필수)

# ❌ FORBIDDEN
cursor --force "Task"             # --force 옵션 없음
cursor --auto-approve "Task"      # 자동 승인 불가능
```

### 3. 출력 형식

```bash
# ⚠️ LIMITATION
# JSON 출력 옵션 없음

# ❌ FORBIDDEN
cursor --json                     # JSON 출력 미지원
cursor --output-format json       # 출력 형식 지정 불가능

# ✅ IDE 상호작용만 가능
```

---

## 📂 세션 관리 규칙

### 1. 세션 재사용 패턴

```bash
# ✅ RECOMMENDED - 기존 창 재사용
cursor -r "$WORKSPACE_DIR"        # 기존 창에서 열기

# ⚠️ CONDITIONAL - 새 창 열기
cursor -n "$WORKSPACE_DIR"        # 새 창 강제 열기
```

### 2. 상태 지속성

```bash
# ✅ Cursor IDE 세션 상태 유지
# - 열린 파일
# - 편집 기록
# - 프로젝트 설정

# ⚠️ NCO는 Cursor 세션 상태를 제어할 수 없음
```

---

## 🔌 MCP 통합 규칙

### 1. MCP 서버 구성

```bash
# ✅ RECOMMENDED - NCO MCP 서버 추가

cursor --add-mcp '{
  "name": "nco-server",
  "command": "node",
  "args": ["/opt/neural-cli-orchestrator/mcp-server/index.js"],
  "env": {
    "NCO_API_URL": "http://localhost:6200",
    "NCO_WS_URL": "ws://localhost:6201",
    "NODE_ENV": "production"
  }
}'
```

### 2. 신뢰 검증

```bash
# ✅ 신뢰할 수 있는 MCP 서버만 등록

# 체크리스트:
# - [ ] 서버 경로 검증 (/opt/trusted-path/)
# - [ ] 명령어 검증 (node, python 등)
# - [ ] 환경 변수 검증 (민감 정보 제외)
# - [ ] 서버 코드 리뷰 완료
```

### 3. 복수 MCP 서버 관리

```bash
# ✅ ALLOWED - 여러 MCP 서버 등록

cursor --add-mcp '{
  "name": "nco-server",
  "command": "node",
  "args": ["/opt/nco-mcp-server/index.js"]
}' \
--add-mcp '{
  "name": "file-server",
  "command": "node",
  "args": ["/opt/file-mcp-server/index.js"]
}' \
--add-mcp '{
  "name": "bash-server",
  "command": "node",
  "args": ["/opt/bash-mcp-server/index.js"]
}'
```

---

## ⚠️ 에러 처리 규칙

### 1. IDE 연결 에러

```bash
# 감지 패턴
- "Failed to connect to Cursor"
- "Cursor is not running"
- "IDE connection timeout"

# 처리 방법
if errorMessage.includes('Failed to connect') {
  // IDE 재시작 권장
  // 또는 대체 AI CLI 사용
}
```

### 2. MCP 서버 실패

```bash
# 감지 패턴
- "MCP server failed to start"
- "MCP connection error"
- "MCP timeout"

# 처리 방법
if errorMessage.includes('MCP') {
  // MCP 서버 로그 확인
  // 서버 재시작
  // 또는 MCP 없이 진행
}
```

### 3. 타임아웃 처리

```bash
# NCO Worker 타임아웃 (120초)
TIMEOUT=120000  # 120초

# Cursor 명령 실행
timeout $TIMEOUT cursor "$WORKSPACE_DIR"

if [ $? -eq 124 ]; then
  # 타임아웃 발생
  echo "Cursor command timed out after ${TIMEOUT}ms"
  # 대체 AI 사용
fi
```

---

## 📊 로깅 및 모니터링

### 1. 로그 레벨

```bash
# ⚠️ Cursor CLI는 로그 레벨 옵션 미제공

# ✅ NCO Worker에서 로깅
echo "[CURSOR] Opening workspace: $WORKSPACE_DIR"
cursor "$WORKSPACE_DIR"
echo "[CURSOR] Exit code: $?"
```

### 2. 디버그 패턴

```bash
# ✅ RECOMMENDED - 상세 로깅

set -x  # Bash debug mode
cursor "$WORKSPACE_DIR"
set +x

# 출력:
# + cursor /path/to/workspace
# + exit code: 0
```

### 3. 모니터링 메트릭

```bash
# 측정 항목:
- [ ] 명령 실행 시간
- [ ] Exit code
- [ ] IDE 상태 (실행 중/중지)
- [ ] MCP 서버 연결 상태
```

---

## ✅ 체크리스트

### 작업 시작 전

```bash
# 필수 체크
- [ ] Rate Limit 상태 확인
- [ ] Cursor IDE 실행 중 확인
- [ ] 워크스페이스 경로 검증
- [ ] MCP 서버 연결 상태 확인 (사용 시)

# 보안 체크
- [ ] 신뢰할 수 있는 경로만 사용
- [ ] MCP 서버 신뢰 검증 완료
- [ ] 환경 변수 안전성 확인
```

### 작업 실행 중

```bash
# 모니터링
- [ ] 명령 실행 시간 측정
- [ ] Exit code 확인
- [ ] 에러 메시지 파싱
- [ ] Rate Limit 감지

# 타임아웃 체크
- [ ] 120초 타임아웃 설정
- [ ] 타임아웃 발생 시 대체 AI 선택
```

### 작업 완료 후

```bash
# 로깅
- [ ] Rate Limit 이벤트 로깅 (발생 시)
- [ ] 에러 로깅 (실패 시)
- [ ] 실행 시간 로깅

# 상태 업데이트
- [ ] Rate Limit 상태 업데이트
- [ ] 다음 작업을 위한 상태 확인
```

---

## 🚫 금지 사항

### 절대 금지

1. ❌ **비대화형 AI 실행 시도 금지**
   ```bash
   # ❌ FORBIDDEN
   cursor "Generate code for feature X"
   ```

2. ❌ **Rate Limit 체크 없이 작업 시작 금지**
   ```bash
   # ❌ FORBIDDEN
   cursor "$WORKSPACE_DIR"  # Rate Limit 체크 없이 실행 금지

   # ✅ REQUIRED
   if rateLimitChecker.isAvailable('cursor-agent'); then
     cursor "$WORKSPACE_DIR"
   fi
   ```

3. ❌ **신뢰할 수 없는 MCP 서버 등록 금지**
   ```bash
   # ❌ FORBIDDEN
   cursor --add-mcp '{"name":"untrusted","command":"sh","args":["/tmp/script.sh"]}'
   ```

### 보안 금지

1. ❌ **워크스페이스 외부 경로 접근 금지**
   ```bash
   # ❌ FORBIDDEN
   cursor "/etc/passwd"           # 시스템 파일 접근 금지
   cursor "/root/.ssh/id_rsa"     # 민감 정보 접근 금지
   ```

2. ❌ **환경 변수에 민감 정보 노출 금지**
   ```bash
   # ❌ FORBIDDEN
   cursor --add-mcp '{
     "env": {
       "PASSWORD": "secret123",   # 평문 비밀번호 금지
       "API_KEY": "sk-..."        # 평문 API 키 금지
     }
   }'
   ```

### 자동화 금지

1. ❌ **NCO Worker에서 Cursor 비대화형 실행 금지**
   ```bash
   # ❌ FORBIDDEN in NCO Worker
   # Cursor CLI는 IDE 상호작용이 필요하므로 자동화 불가능
   ```

---

## 🔗 관련 문서

### CLI AI 문서

- **CLI Reference**: `../../.nco-workspace/docs/cli-ai/CURSOR-CLI-REFERENCE.md`
- **NCO 통합 가이드**: `../../.nco-workspace/docs/cli-ai/CURSOR-NCO-INTEGRATION.md`
- **Rate Limit 문서**: `../../.nco-workspace/docs/cli-ai/AI-RATE-LIMIT-POLICIES.md`
- **설정 파일**: `../../.nco-workspace/config/cli-ai/cursor-config.json`

### 규칙 문서

- **Rate Limit 체크 규칙**: `RATE-LIMIT-CHECK-RULES.md`
- **필수 문서 규칙**: `../../.nco-rules/MANDATORY-CLI-AI-DOCUMENTATION.md`

### NCO 문서

- **NCO API**: `http://localhost:6200/api-docs`
- **NCO WebSocket**: `ws://localhost:6201`

---

## 📝 NCO Worker 통합 예시

### 제한적 사용 사례

```bash
#!/bin/bash
# NCO Worker에서 Cursor 사용 (제한적)

# 1. Rate Limit 체크
if ! rateLimitChecker.isAvailable('cursor-agent'); then
  echo "Cursor is rate limited"
  exit 1
fi

# 2. IDE 상태 확인
if ! pgrep -x "Cursor" > /dev/null; then
  echo "Cursor IDE is not running"
  exit 1
fi

# 3. 프로젝트 열기 (IDE 상호작용)
cursor "$WORKSPACE_DIR"

# ⚠️ WARNING
# 이후 작업은 IDE에서 수동 진행 필요
# 자동화 불가능
```

### MCP 서버를 통한 간접 통합 (권장)

```bash
#!/bin/bash
# MCP 서버를 통한 NCO 기능 추가

# 1. MCP 서버 등록
cursor --add-mcp '{
  "name": "nco-server",
  "command": "node",
  "args": ["/opt/nco-mcp-server/index.js"],
  "env": {
    "NCO_API_URL": "http://localhost:6200"
  }
}'

# 2. IDE에서 MCP를 통해 NCO 작업 제출 가능
# (사용자가 IDE에서 수동 실행)
```

### 대안: 다른 CLI 사용 (권장)

```bash
#!/bin/bash
# 비대화형 AI 작업은 다른 CLI 사용

# Cursor 대신 Claude Code 사용
if rateLimitChecker.isAvailable('claude-code'); then
  claude --print --json "$PROMPT"
elif rateLimitChecker.isAvailable('codex'); then
  codex exec --json "$PROMPT"
else
  echo "No available AI CLI"
  exit 1
fi
```

---

## 🎯 요약

| 항목 | 상태 | 비고 |
|------|------|------|
| **비대화형 AI 실행** | ❌ 불가능 | IDE 상호작용 필수 |
| **NCO Worker 자동화** | ❌ 불가능 | 수동 실행만 가능 |
| **Rate Limit 체크** | ✅ 필수 | 작업 전 체크 필수 |
| **MCP 통합** | ✅ 가능 | 간접 NCO 기능 추가 |
| **IDE 기능** | ✅ 가능 | 프로젝트 관리, 파일 탐색 |
| **권장 대안** | Claude Code, Codex | 비대화형 AI 작업용 |

---

## 🚨 최종 권고사항

### Cursor Agent 사용 시나리오

1. **IDE 작업이 필요한 경우**
   - ✅ Cursor IDE를 직접 사용
   - ✅ MCP 서버를 통한 간접 통합

2. **비대화형 AI 작업이 필요한 경우**
   - ❌ Cursor CLI 사용 금지
   - ✅ **Claude Code CLI 사용 (권장)**
   - ✅ Codex CLI 사용
   - ✅ Copilot CLI 사용

3. **혼합 워크플로우**
   - IDE: Cursor IDE로 프로젝트 관리
   - AI 작업: Claude Code/Codex로 자동화
   - 통합: MCP 서버로 연결

---

**규칙 적용일**: 2025-12-16
**규칙 버전**: 1.0.0
**상태**: ✅ 활성화됨
**통합 상태**: ⚠️ 제한적 지원 (IDE 전용, 비대화형 실행 불가능)

---

## 🚨 협업 세션 완료 규칙 (MANDATORY)

> **규칙 문서**: `.nco-rules/MANDATORY-COLLABORATION-SESSION-RULES.md`

### 필수 요구사항

1. **협업 세션 생성 시**: 반드시 고유 session_id 기록
2. **작업 완료 시**: 반드시 세션 완료 처리

```bash
# ✅ REQUIRED - 작업 완료 시
POST /api/collaboration/sessions/{session_id}/complete
```

### 절대 금지

- ❌ 세션을 `active` 상태로 방치 금지
- ❌ 완료 처리 없이 세션 종료 금지
- ❌ 이전 세션 완료 전 새 세션 생성 금지

**⚠️ 위반 시 규칙 위반으로 기록됨**
