# GitHub Copilot CLI NCO 통합 규칙

> **CLI**: `copilot`
> **Provider ID**: `copilot`
> **규칙 버전**: 1.0.0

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

1. **Copilot Config**: `.nco-workspace/config/cli-ai/copilot-config.json`
2. **Subagent Trigger Rules**: `.nco-rules/cli-ai/NCO-SUBAGENT-TRIGGER-RULES.md` (Auto-trigger)

**⚠️ Subagent 키워드 감지 시 스킬 자동 로드 필수**

---

## Kanban Usage Rules - MANDATORY

**Full rules:** `.nco-rules/KANBAN-BOARD-RULES.md`

### Required Fields (작업 생성 시 필수)
| Field | Example | Note |
|-------|---------|------|
| `title` | `UI-1: 인터페이스 개선` | PREFIX-NUMBER 형식 |
| `workspace` | `NCO-Dashboard` | `default` ❌ 금지 |
| `assignedTo` | `copilot` | AI 필수 지정 |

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

### 1. 비대화형 모드 필수

```bash
# ✅ REQUIRED
-p, --prompt <text>

# ❌ FORBIDDEN
# 대화형 모드로 실행 금지 (작업 중단됨)
copilot  # 대화형 모드
copilot -i "prompt"  # 대화형 모드
```

### 2. 도구 허용 필수 (비대화형 모드)

```bash
# ✅ REQUIRED (비대화형 모드에서 필수)
--allow-all-tools

# 또는 ✅ REQUIRED (특정 도구만 허용)
--allow-tool "Bash" --allow-tool "Edit" --allow-tool "Read"

# ❌ FORBIDDEN
# 비대화형 모드에서 도구 허용 없이 실행 금지
copilot -p "prompt"  # 도구 실행 실패
```

### 3. 조용한 모드 권장

```bash
# ✅ RECOMMENDED (스크립팅 및 파싱 용이)
--silent

# ⚠️ OPTIONAL
# silent 없이 실행 시 추가 메시지 포함
```

---

## 📋 Rate Limit 정책

### 1. GitHub API Rate Limits

**공식 문서**: https://docs.github.com/en/rest/overview/resources-in-the-rest-api#rate-limiting

**제한 사항**:
- **인증된 사용자**: 시간당 5,000 요청
- **인증되지 않은 사용자**: 시간당 60 요청
- **Copilot API**: GitHub 계정별 제한

### 2. Rate Limit 감지

**HTTP 응답 코드**:
```bash
# HTTP 429 - Rate Limit Exceeded
```

**헤더 확인**:
```typescript
X-RateLimit-Limit        // 요청 한도
X-RateLimit-Remaining    // 남은 요청 수
X-RateLimit-Reset        // 리셋 시간 (Unix timestamp)
```

### 3. 기본 쿨다운 시간

| 에러 타입 | 쿨다운 시간 | 근거 |
|-----------|------------|------|
| HTTP 429 (X-RateLimit-Reset 있음) | Reset 시간까지 | 헤더 값 사용 |
| HTTP 429 (X-RateLimit-Reset 없음) | 3600초 (1시간) | GitHub API 기본값 |
| `API rate limit exceeded` | 3600초 (1시간) | GitHub API 기본값 |
| 기타 Rate Limit | 3600초 (1시간) | 안전한 기본값 |

### 4. Rate Limit 체크 패턴

```typescript
// 작업 전 체크
if (!rateLimitChecker.isAvailable('copilot')) {
  const info = rateLimitChecker.getInfo('copilot');
  throw new Error(`Copilot is rate limited: ${info.reason} (retry in ${info.retryAfterFormatted})`);
}

// 응답에서 Rate Limit 확인
if (response.status === 429) {
  const resetTime = response.headers.get('X-RateLimit-Reset');
  const cooldownMs = resetTime
    ? (parseInt(resetTime) * 1000 - Date.now())
    : 3600000;
  rateLimitManager.setLimit('copilot', cooldownMs);
}

// X-RateLimit-Remaining 확인
const remaining = response.headers.get('X-RateLimit-Remaining');
if (remaining === '0') {
  // Rate limit 임박 경고
}
```

---

## 🔒 보안 정책

### 1. Tool Allow/Deny Lists

**모든 도구 허용 (신뢰 환경)**:
```bash
# ✅ 개발 환경에서 권장
--allow-all-tools

# ⚠️ CAUTION
# 프로덕션 환경에서는 신중하게 사용
```

**특정 도구만 허용 (높은 보안)**:
```bash
# ✅ RECOMMENDED (프로덕션)
--allow-tool "Bash" \
--allow-tool "Edit" \
--allow-tool "Read"

# ✅ 읽기 전용 (매우 안전)
--allow-tool "Read" \
--allow-tool "Bash(grep:*)" \
--allow-tool "Bash(find:*)"
```

**위험한 도구 거부**:
```bash
# ✅ RECOMMENDED (선택적 차단)
--allow-all-tools \
--deny-tool "shell(git push)" \
--deny-tool "shell(rm -rf)" \
--deny-tool "shell(sudo:*)"
```

### 2. 도구 거부 우선순위

```bash
# --deny-tool이 --allow-tool보다 우선함
--allow-tool "shell(*)" \
--deny-tool "shell(rm:*)"  # rm 명령만 차단
```

### 3. 보안 레벨별 설정

**높은 신뢰도 (개발 환경)**:
```bash
copilot -p "$PROMPT" --allow-all-tools --silent
```

**중간 신뢰도 (테스트 환경)**:
```bash
copilot -p "$PROMPT" \
  --allow-tool "Bash(grep:*)" \
  --allow-tool "Read" \
  --deny-tool "shell(rm:*)" \
  --silent
```

**낮은 신뢰도 (사용자 입력 처리)**:
```bash
copilot -p "$PROMPT" \
  --allow-tool "Read" \
  --allow-tool "Bash(grep:*)" \
  --deny-tool "shell(*)" \
  --silent
```

---

## 🔧 디렉토리 접근 규칙

### 1. --add-dir Whitelist

```bash
# ✅ RECOMMENDED (특정 디렉토리만 허용)
--add-dir /home/user/projects \
--add-dir /tmp/workspace

# 여러 디렉토리 허용 (여러 번 사용)
--add-dir "$WORKSPACE_DIR" \
--add-dir "$TEMP_DIR"
```

### 2. --allow-all-paths 제한

```bash
# ⚠️ CAUTION (신뢰 환경에서만)
--allow-all-paths

# ❌ FORBIDDEN
# 프로덕션 환경에서 --allow-all-paths 사용 금지
# 사용자 입력 처리 시 --allow-all-paths 금지
```

### 3. Temporary Directory 정책

```bash
# ✅ RECOMMENDED (보안 강화)
--disallow-temp-dir

# ⚠️ DEFAULT
# 기본값으로 임시 디렉토리 접근 허용됨
```

---

## 🤖 모델 선택 규칙

### 1. Claude Models

**지원 모델**:
```bash
# ✅ RECOMMENDED (균형잡힌 성능)
--model claude-sonnet-4.5

# ✅ 빠른 응답
--model claude-haiku-4.5

# ✅ 강력한 분석
--model claude-opus-4.5

# ✅ 안정적인 모델
--model claude-sonnet-4
```

**사용 사례**:
| 모델 | 최적 사용 사례 | 속도 | 비용 |
|------|-------------|------|------|
| `claude-opus-4.5` | 복잡한 분석, 긴 콘텐츠 | 느림 | 높음 |
| `claude-sonnet-4.5` | 균형잡힌 성능 (권장) | 중간 | 중간 |
| `claude-haiku-4.5` | 빠른 응답 필요 | 빠름 | 낮음 |

### 2. GPT Models

**지원 모델**:
```bash
# ✅ 코드 최적화
--model gpt-5.1-codex-max      # 최대 코드 최적화
--model gpt-5.1-codex          # 코드 생성 및 개선
--model gpt-5.1-codex-mini     # 간단한 코드 작업

# ✅ 범용
--model gpt-5.2                # 최신 GPT-5.2
--model gpt-5.1                # GPT-5.1
--model gpt-5                  # 표준 GPT-5
--model gpt-5-mini             # 경량 GPT-5

# ✅ 안정적
--model gpt-4.1                # 안정적인 GPT-4
```

**사용 사례**:
| 모델 | 최적 사용 사례 | 속도 | 비용 |
|------|-------------|------|------|
| `gpt-5.1-codex-max` | 고도의 코드 최적화 | 느림 | 높음 |
| `gpt-5.1-codex` | 코드 생성 및 개선 | 중간 | 중간 |
| `gpt-5.1-codex-mini` | 간단한 코드 작업 | 빠름 | 낮음 |
| `gpt-5.2` | 최신 기능 | 중간 | 중간 |
| `gpt-4.1` | 안정성 중시 | 중간 | 중간 |

### 3. Gemini Models

**지원 모델**:
```bash
# ✅ 다목적
--model gemini-3-pro-preview
```

**사용 사례**:
| 모델 | 최적 사용 사례 | 속도 | 비용 |
|------|-------------|------|------|
| `gemini-3-pro-preview` | 다목적 작업 | 중간 | 낮음 |

### 4. 모델 선택 가이드라인

```bash
# ✅ RECOMMENDED (기본값)
--model gpt-5                  # 범용 작업

# ✅ 코드 생성/분석
--model gpt-5.1-codex          # 코드 중심 작업

# ✅ 빠른 응답
--model claude-haiku-4.5       # 속도 우선

# ✅ 복잡한 분석
--model claude-opus-4.5        # 정확도 우선

# ✅ 비용 절감
--model gpt-5-mini             # 경량 작업
--model gemini-3-pro-preview   # 비용 효율
```

---

## 🛠️ 도구 제어 규칙

### 1. --allow-all-tools vs Specific Tools

**모든 도구 허용**:
```bash
# ✅ RECOMMENDED (신뢰 환경)
copilot -p "$PROMPT" --allow-all-tools --silent

# 사용 시기:
# - 개발 환경
# - 신뢰할 수 있는 프롬프트
# - 완전한 자동화 필요
```

**특정 도구만 허용**:
```bash
# ✅ RECOMMENDED (보안 우선)
copilot -p "$PROMPT" \
  --allow-tool "Bash" \
  --allow-tool "Edit" \
  --allow-tool "Read" \
  --silent

# 사용 시기:
# - 프로덕션 환경
# - 사용자 입력 처리
# - 높은 보안 필요
```

### 2. --allow-tool 패턴

**지원 도구**:
```bash
# 파일 작업
--allow-tool "Read"            # 파일 읽기
--allow-tool "Write"           # 파일 작성
--allow-tool "Edit"            # 파일 편집

# 쉘 명령
--allow-tool "Bash"            # 모든 Bash 명령
--allow-tool "Bash(grep:*)"    # grep 명령만
--allow-tool "Bash(find:*)"    # find 명령만
--allow-tool "shell(git:*)"    # Git 명령

# MCP 도구
--allow-tool "MyMCP"           # MCP 서버의 모든 도구
--allow-tool "MyMCP(tool1)"    # 특정 MCP 도구
```

**패턴 매칭**:
```bash
# Wildcard 사용
--allow-tool "shell(git:*)"    # 모든 git 명령
--allow-tool "Bash(*)"         # 모든 Bash 명령

# 정확한 명령만
--allow-tool "shell(git status)"
--allow-tool "shell(git diff)"
```

### 3. --deny-tool 패턴

**위험한 작업 차단**:
```bash
# ✅ RECOMMENDED
--deny-tool "shell(rm -rf)"    # 강제 삭제 방지
--deny-tool "shell(git push)"  # 원격 푸시 방지
--deny-tool "shell(sudo:*)"    # sudo 명령 방지
--deny-tool "shell(chmod:*)"   # 권한 변경 방지
```

**우선순위**:
```bash
# --deny-tool이 --allow-tool보다 우선
--allow-all-tools \
--deny-tool "shell(rm -rf)"    # rm -rf만 차단
```

### 4. Parallel Execution 제어

```bash
# ✅ OPTIONAL (도구 순차 실행)
--disable-parallel-tools-execution

# 사용 시기:
# - 파일 시스템 충돌 방지
# - 순차 실행 필요
# - 디버깅 용이성
```

---

## 📁 디렉토리 접근 규칙

### 1. --add-dir Whitelist

```bash
# ✅ RECOMMENDED (특정 디렉토리만 허용)
copilot -p "$PROMPT" \
  --add-dir "$WORKSPACE_DIR" \
  --allow-all-tools \
  --silent

# 여러 디렉토리 허용
copilot -p "$PROMPT" \
  --add-dir /home/user/projects \
  --add-dir /tmp/workspace \
  --add-dir /var/log/nco \
  --allow-all-tools \
  --silent
```

### 2. --allow-all-paths 제한

```bash
# ⚠️ CAUTION (전체 파일 시스템 접근)
--allow-all-paths

# ✅ 사용 가능한 경우:
# - 개발 환경
# - 신뢰할 수 있는 프롬프트
# - 전체 파일 시스템 접근 필요

# ❌ FORBIDDEN
# - 프로덕션 환경
# - 사용자 입력 처리
# - 민감한 데이터 처리
```

### 3. Temporary Directory 정책

```bash
# ✅ RECOMMENDED (보안 강화)
--disallow-temp-dir

# 사용 시기:
# - 민감한 데이터 처리
# - 임시 파일 쓰기 방지
# - 보안 강화 필요

# ⚠️ DEFAULT
# 기본값으로 시스템 임시 디렉토리 접근 허용됨
```

---

## 🔗 MCP 통합 규칙

### 1. Additional MCP Configuration

**JSON 문자열 사용**:
```bash
copilot -p "$PROMPT" \
  --additional-mcp-config '[{"name":"my-server","command":"node","args":["server.js"]}]' \
  --allow-all-tools \
  --silent
```

**JSON 파일 사용**:
```bash
copilot -p "$PROMPT" \
  --additional-mcp-config /path/to/mcp-config.json \
  --allow-all-tools \
  --silent
```

**MCP 설정 예시** (`mcp-config.json`):
```json
[
  {
    "name": "my-custom-mcp",
    "command": "node",
    "args": ["/path/to/server.js"]
  },
  {
    "name": "python-mcp",
    "command": "python",
    "args": ["/path/to/mcp_server.py"]
  }
]
```

### 2. Builtin MCP 관리

**모든 내장 MCP 비활성화**:
```bash
copilot -p "$PROMPT" \
  --disable-builtin-mcps \
  --additional-mcp-config /path/to/mcp-config.json \
  --allow-all-tools \
  --silent
```

**특정 MCP 서버 비활성화**:
```bash
copilot -p "$PROMPT" \
  --disable-mcp-server "github" \
  --disable-mcp-server "slack" \
  --allow-all-tools \
  --silent
```

### 3. MCP Server Trust Levels

**모든 GitHub MCP 도구 활성화**:
```bash
copilot -p "$PROMPT" \
  --enable-all-github-mcp-tools \
  --allow-all-tools \
  --silent
```

**MCP 도구 허용/거부**:
```bash
# 특정 MCP 서버의 모든 도구 허용
--allow-tool "MyMCP"

# 특정 MCP 도구만 허용
--allow-tool "MyMCP(tool1)"
--allow-tool "MyMCP(tool2)"

# 특정 MCP 도구 거부 (하나 제외)
--deny-tool "MyMCP(denied_tool)" \
--allow-tool "MyMCP"
```

---

## 📝 세션 관리 규칙

### 1. --continue (최근 세션 재개)

```bash
# ✅ RECOMMENDED (최근 세션 재개)
copilot --continue --allow-all-tools --silent

# 사용 시기:
# - 이전 작업 이어서 진행
# - 컨텍스트 유지 필요
# - 세션 ID 모를 때
```

### 2. --resume with Session ID

```bash
# ✅ RECOMMENDED (특정 세션 재개)
copilot --resume <session-id> --allow-all-tools --silent

# 사용 시기:
# - 특정 세션으로 돌아가기
# - 여러 세션 중 선택
# - 세션 ID 알고 있을 때
```

### 3. State Persistence

**NCO Worker 세션 관리**:
```bash
# 새 작업 시작
copilot -p "$PROMPT" --allow-all-tools --silent > output.txt

# 세션 ID 저장
SESSION_ID=$(extract_session_id output.txt)

# 나중에 재개
copilot --resume "$SESSION_ID" --allow-all-tools --silent
```

**세션 ID 추출 예시**:
```bash
# 세션 ID는 Copilot 응답에서 추출 가능
# (구체적인 형식은 Copilot CLI 버전에 따라 다름)
```

---

## 📊 로깅 및 출력 규칙

### 1. --log-level 지정

**로그 레벨**:
```bash
--log-level none       # 로깅 비활성화
--log-level error      # 에러만
--log-level warning    # 경고 이상
--log-level info       # 일반 정보 (권장)
--log-level debug      # 상세 디버깅
--log-level all        # 모든 로그
--log-level default    # 기본 설정
```

**사용 예시**:
```bash
# ✅ RECOMMENDED (프로덕션)
copilot -p "$PROMPT" \
  --allow-all-tools \
  --log-level info \
  --log-dir /var/log/nco/copilot \
  --silent

# ✅ RECOMMENDED (디버깅)
copilot -p "$PROMPT" \
  --allow-all-tools \
  --log-level debug \
  --log-dir /var/log/nco/copilot \
  --silent
```

### 2. --silent Mode Requirements

```bash
# ✅ REQUIRED (스크립팅)
--silent

# 효과:
# - 에이전트 응답만 출력
# - 다른 메시지 제거
# - 파싱 용이
```

### 3. Color Output 제어

```bash
# ✅ RECOMMENDED (로그 파싱)
--no-color

# 사용 시기:
# - 로그 파일에 저장
# - 파싱 필요
# - 색상 코드 제거 필요
```

**출력 파싱 예시**:
```bash
# 색상 제거하고 출력 저장
copilot -p "$PROMPT" \
  --allow-all-tools \
  --no-color \
  --silent \
  > output.txt

# JSON 파싱 (색상 없이)
copilot -p "$PROMPT" \
  --allow-all-tools \
  --no-color \
  --silent \
  | jq '.response'
```

---

## ⚠️ 에러 처리 규칙

### 1. Tool Execution Failures

**감지**:
```bash
# Exit code 확인
if [ $? -ne 0 ]; then
  echo "Tool execution failed"
fi
```

**처리**:
```typescript
// 도구 실행 실패 감지
if (output.includes('tool execution failed')) {
  // 재시도 또는 대체 AI 사용
}
```

### 2. Permission Denied Errors

**감지 패턴**:
- `Permission denied`
- `Access denied`
- `Unauthorized`

**해결책**:
```bash
# --add-dir로 디렉토리 추가
copilot -p "$PROMPT" \
  --add-dir "$REQUIRED_DIR" \
  --allow-all-tools \
  --silent

# 또는 --allow-all-paths (신중하게)
copilot -p "$PROMPT" \
  --allow-all-paths \
  --allow-all-tools \
  --silent
```

### 3. Model Unavailability

**감지 패턴**:
- `Model not found`
- `Invalid model`
- `Model unavailable`

**해결책**:
```bash
# 지원되는 모델로 변경
copilot -p "$PROMPT" \
  --model claude-sonnet-4.5 \
  --allow-all-tools \
  --silent

# 기본 모델 사용 (--model 생략)
copilot -p "$PROMPT" \
  --allow-all-tools \
  --silent
```

### 4. GitHub API Errors (429, Quota)

**429 에러 (Rate Limit Exceeded)**:
```typescript
// HTTP 429 감지
if (response.status === 429) {
  const resetTime = response.headers.get('X-RateLimit-Reset');
  const cooldownMs = resetTime
    ? (parseInt(resetTime) * 1000 - Date.now())
    : 3600000; // 1시간 기본값

  rateLimitManager.setLimit('copilot', cooldownMs);
  throw new Error(`Rate limited. Reset at ${resetTime}`);
}
```

**Quota Exceeded**:
```typescript
// Quota 초과 감지
if (errorMessage.includes('quota exceeded')) {
  // 24시간 쿨다운
  rateLimitManager.setLimit('copilot', 24 * 60 * 60 * 1000);
  throw new Error('GitHub API quota exceeded');
}
```

**에러 처리 패턴**:
```bash
# 재시도 로직
for i in {1..3}; do
  copilot -p "$PROMPT" --allow-all-tools --silent > output.txt
  if [ $? -eq 0 ]; then
    break
  fi
  sleep 60  # 1분 대기 후 재시도
done
```

---

## 📋 실행 패턴 규칙

### 기본 실행 패턴 (MANDATORY)

```bash
copilot \
  -p "$PROMPT" \
  --allow-all-tools \
  --silent \
  --model gpt-5 \
  --add-dir "$WORKSPACE_DIR" \
  > "$OUTPUT_FILE"
```

### 안전한 실행 패턴 (프로덕션)

```bash
copilot \
  -p "$PROMPT" \
  --allow-tool "Bash(grep:*)" \
  --allow-tool "Read" \
  --deny-tool "shell(rm:*)" \
  --deny-tool "shell(git push)" \
  --silent \
  --model claude-sonnet-4.5 \
  --add-dir "$WORKSPACE_DIR" \
  --log-level info \
  --log-dir "$LOG_DIR" \
  --no-color \
  > "$OUTPUT_FILE"
```

### 로깅 포함 실행 패턴

```bash
copilot \
  -p "$PROMPT" \
  --allow-all-tools \
  --silent \
  --model gpt-5 \
  --add-dir "$WORKSPACE_DIR" \
  --log-level debug \
  --log-dir /var/log/nco/copilot \
  --no-color \
  > "$OUTPUT_FILE" 2> "$LOG_DIR/error.log"
```

---

## ✅ 체크리스트

### 작업 시작 전 (Pre-Execution Security Checks)

- [ ] Rate Limit 상태 확인 (`rateLimitChecker.isAvailable('copilot')`)
- [ ] 쿨다운 시간 확인
- [ ] 대체 AI 확인 (Rate Limited인 경우)
- [ ] 프롬프트 검증 (악의적 입력 체크)
- [ ] 필요한 디렉토리 접근 권한 확인
- [ ] 도구 허용 목록 검토
- [ ] 모델 가용성 확인

### 작업 실행 중 (Execution)

- [ ] `-p, --prompt` 옵션 사용 (비대화형 모드)
- [ ] `--allow-all-tools` 또는 `--allow-tool` 사용
- [ ] `--silent` 옵션 사용 (권장)
- [ ] `--model` 옵션으로 모델 지정
- [ ] `--add-dir`로 작업 디렉토리 지정
- [ ] `--log-level`로 로그 활성화 (프로덕션)
- [ ] `--no-color`로 색상 제거 (파싱 용이)

### 작업 완료 후 (Post-Execution Validation)

- [ ] Exit code 확인 (`$?`)
- [ ] 출력 파일 생성 확인
- [ ] Rate Limit 에러 체크
- [ ] Permission 에러 체크
- [ ] 로그 파일 검토 (에러 확인)
- [ ] Rate Limit 이벤트 로깅
- [ ] 다음 작업을 위한 상태 업데이트

### 로그 검증 (Log Verification)

- [ ] 로그 파일 존재 확인
- [ ] 에러 메시지 파싱
- [ ] Rate Limit 헤더 확인
- [ ] 도구 실행 로그 확인
- [ ] 모델 응답 로그 확인

---

## 🔗 관련 문서

- **CLI Reference**: `../../.nco-workspace/docs/cli-ai/COPILOT-CLI-REFERENCE.md`
- **NCO 통합 가이드**: `../../.nco-workspace/docs/cli-ai/COPILOT-NCO-INTEGRATION.md`
- **Rate Limit 문서**: `../../.nco-workspace/docs/cli-ai/COPILOT-RATE-LIMIT.md`
- **설정 파일**: `../../.nco-workspace/config/cli-ai/copilot-config.json`
- **Rate Limit 정책**: `../../.nco-workspace/docs/cli-ai/AI-RATE-LIMIT-POLICIES.md`
- **Rate Limit 체크 규칙**: `RATE-LIMIT-CHECK-RULES.md`

---

## 🚫 금지 사항 요약

### 절대 금지 (FORBIDDEN)

1. ❌ 대화형 모드로 NCO Worker 실행 금지
2. ❌ 비대화형 모드에서 도구 허용 없이 실행 금지
3. ❌ Rate Limit 체크 없이 작업 시작 금지
4. ❌ 프로덕션 환경에서 `--allow-all-paths` 무분별 사용 금지
5. ❌ 사용자 입력 처리 시 `--allow-all-tools` 무조건 사용 금지

### 보안 금지

1. ❌ 신뢰할 수 없는 환경에서 `--allow-all-tools` 사용 금지
2. ❌ 민감한 데이터 처리 시 임시 디렉토리 접근 허용 금지
3. ❌ 위험한 도구 허용 금지 (rm -rf, sudo 등)

---

**규칙 적용일**: 2025-01-13
**규칙 버전**: 1.0.0
**상태**: ✅ 활성화됨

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
