# Aider CLI NCO 통합 규칙

> **CLI**: `aider`
> **Provider ID**: `aider`
> **Backend**: `Gemini API` (via litellm)
> **Model**: `gemini/gemini-2.5-flash`
> **규칙 버전**: 1.1.0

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

## Kanban Usage Rules - MANDATORY

**Full rules:** `.nco-rules/KANBAN-BOARD-RULES.md`

### Required Fields (작업 생성 시 필수)
| Field | Example | Note |
|-------|---------|------|
| `title` | `PERF-1: 성능 최적화` | PREFIX-NUMBER 형식 |
| `workspace` | `NCO-Dashboard` | `default` ❌ 금지 |
| `assignedTo` | `aider` | AI 필수 지정 |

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

## 🔑 Gemini API 백엔드 구성 (2025-12-31 추가)

### API 키 설정

| 항목 | 값 |
|------|-----|
| 환경변수 | `GEMINI_API_KEY` |
| 위치 | `/opt/neural-cli-orchestrator/.env` |
| 모델 | `gemini/gemini-2.5-flash` |
| 통합 라이브러리 | litellm |

### 설정 예시

```bash
# /opt/neural-cli-orchestrator/.env
GEMINI_API_KEY=AIzaSy...your-key-here
```

### NCO 모드 지원

| 모드 | 지원 | 테스트 상태 |
|------|------|-----------|
| Individual | ✅ | 검증 완료 |
| Parallel | ✅ | 검증 완료 |
| Discussion | ✅ | 검증 완료 |
| Consensus | ✅ | 지원됨 |

### 성능 지표

- **응답 시간**: 약 8-10초
- **비용**: 약 $0.0038 per request
- **토큰**: ~2.5k 전송, ~1.2k 수신
- **Rate Limit**: 15 RPM (분당 15 요청, Free tier)

### 중요 사항

1. ⚠️ `GEMINI_API_KEY`는 Aider 전용 (NCO의 `GEMINI_API_KEYS`와 별도 관리)
2. ⚠️ litellm이 `gemini/` 프리픽스로 모델 자동 라우팅
3. ⚠️ Free tier 사용 시 일일 쿼터 한도 주의

---

## 🔌 NCO 도구 통합 (2025-12-31 추가)

### Aider NCO 도구 접근

Aider는 NCO Proxy를 통해 다음 도구에 접근 가능합니다:

| 카테고리 | 도구 | 설명 |
|---------|------|------|
| **File** | `nco_read_file`, `nco_write_file`, `nco_edit_file` | 파일 읽기/쓰기/수정 |
| **Search** | `nco_search_content`, `nco_search_files` | grep, glob 검색 |
| **MCP** | `nco_list_mcps`, `nco_execute_mcp` | MCP 서버 도구 실행 |
| **Skill** | `nco_list_skills`, `nco_execute_skill` | NCO 스킬 사용 |
| **Terminal** | `nco_terminal` | 터미널 명령 실행 |
| **Chat** | `nco_chat_send`, `nco_chat_parallel`, `nco_chat_discussion` | 다른 AI와 협업 |

### 사용 방법

#### 1. NCO Aider Proxy CLI
```bash
# 대화형 모드
npx ts-node scripts/nco-aider-proxy.ts --interactive

# 단일 프롬프트
npx ts-node scripts/nco-aider-proxy.ts --prompt "src/App.tsx 분석해줘"
```

#### 2. 코드에서 직접 사용
```typescript
import {
  getAiderNCOSystemPrompt,
  parseAiderNCOToolCalls,
  executeAiderNCOTools,
  formatAiderNCOToolResults
} from '@/lib/aider-nco-integration';

// 1. 시스템 프롬프트 주입
const systemPrompt = getAiderNCOSystemPrompt();

// 2. Aider 응답에서 도구 호출 파싱
const toolCalls = parseAiderNCOToolCalls(aiderResponse);

// 3. 도구 실행
const results = await executeAiderNCOTools(toolCalls);

// 4. 결과 포맷팅
const formattedResults = formatAiderNCOToolResults(results);
```

### Aider 도구 호출 형식

Aider가 NCO 도구를 사용하려면 다음 형식 사용:

```nco-tool
{
  "tool": "nco_search_content",
  "parameters": {
    "query": "useState",
    "path": "/mnt/d/NCO-Dashboard/src"
  }
}
```

### 관련 파일

- `scripts/nco-aider-proxy.ts` - NCO Aider Proxy CLI
- `src/lib/aider-nco-integration.ts` - NCO 도구 통합 라이브러리
- `src/lib/ai-orchestrator.ts` - Aider 에이전트 등록

---

## 🚨 필수 사전 확인 문서

1. **Aider Config**: `.nco-workspace/config/cli-ai/aider-config.json`
2. **Subagent Trigger Rules**: `.nco-rules/cli-ai/NCO-SUBAGENT-TRIGGER-RULES.md` (Auto-trigger)

**⚠️ Subagent 키워드 감지 시 스킬 자동 로드 필수**

---

## 🚨 절대 규칙 (MANDATORY)

### 1. 자동 승인 모드 필수

```bash
# ✅ REQUIRED (NCO 자동화 환경)
--yes-always

# ❌ FORBIDDEN
# 대화형 승인 모드 금지 (자동화 환경에서 작업 중단 발생)
```

### 2. 모델 명시 필수

```bash
# ✅ REQUIRED
--model "claude-3-5-sonnet-20241022"
# 또는
--model "gpt-4o"

# ❌ FORBIDDEN
# 모델 미지정 금지 (예측 불가능한 결과)
```

### 3. Git 워킹 디렉토리 지정 필수

```bash
# ✅ REQUIRED
aider --model "$MODEL" --message "$PROMPT" /path/to/files

# ❌ FORBIDDEN
# 파일 경로 없이 실행 금지
```

---

## ✅ 권장 규칙

### 1. 자동 커밋 비활성화

```bash
# ✅ RECOMMENDED (NCO가 커밋 관리)
--no-auto-commits

# ⚠️ CONDITIONAL
# 자동 커밋 필요 시에만 활성화
```

### 2. 파일 감시 활성화

```bash
# ✅ RECOMMENDED
--watch-files

# ⚠️ OPTIONAL
# 필요 시에만 활성화
```

### 3. 메시지 모드 사용

```bash
# ✅ RECOMMENDED (비대화형)
--message "$PROMPT"

# ❌ FORBIDDEN (NCO 환경)
# 대화형 모드 금지
```

### 4. 출력 형식

```bash
# ✅ RECOMMENDED
--no-pretty  # 파싱 용이

# ⚠️ OPTIONAL
--dark-mode  # 가독성
```

---

## 📋 실행 패턴 규칙

### 기본 실행 패턴 (MANDATORY)

```bash
aider \
  --model "claude-3-5-sonnet-20241022" \
  --message "$PROMPT" \
  --yes-always \
  --no-auto-commits \
  /path/to/target/files
```

### 리팩토링 패턴

```bash
aider \
  --model "claude-3-5-sonnet-20241022" \
  --message "Refactor: $REFACTOR_INSTRUCTIONS" \
  --yes-always \
  --no-auto-commits \
  src/**/*.ts
```

### 다중 파일 수정 패턴

```bash
aider \
  --model "claude-3-5-sonnet-20241022" \
  --message "$PROMPT" \
  --yes-always \
  --no-auto-commits \
  --read src/types/*.ts \
  src/lib/*.ts
```

---

## 🔑 Aider 강점 활용

### Git-Aware 기능

1. ✅ 변경 사항 자동 추적
2. ✅ diff 기반 수정
3. ✅ 이전 변경 참조 가능

### 다중 파일 처리

1. ✅ 여러 파일 동시 수정
2. ✅ 파일 간 종속성 인식
3. ✅ 일관된 리팩토링

### 권장 사용 시나리오

| 시나리오 | Aider 적합성 | 이유 |
|----------|-------------|------|
| 대규모 리팩토링 | ⭐⭐⭐ | 다중 파일 일관성 |
| 타입 마이그레이션 | ⭐⭐⭐ | 전체 코드베이스 처리 |
| API 변경 적용 | ⭐⭐⭐ | 의존성 자동 업데이트 |
| 단일 버그 수정 | ⭐ | 다른 AI가 더 빠름 |
| 문서 작성 | ⭐⭐ | 코드 컨텍스트 활용 |

---

## 🔒 보안 규칙

### 금지 사항

1. ❌ `.env`, `credentials.json` 등 비밀 파일 포함 금지
2. ❌ 민감한 정보가 포함된 메시지 금지
3. ❌ 외부 API 키가 노출된 파일 수정 금지

### 필수 사항

1. ✅ `.aiderignore` 파일로 민감 파일 제외
2. ✅ 워크스페이스 경로 검증
3. ✅ 수정 전 Git 상태 확인

---

## 📊 에러 처리 규칙

### Exit Code 처리

- `0`: 성공
- `1`: 실패 (수정 불가)
- 기타: 에러

### Rate Limit 감지

```
에러 패턴:
- "rate limit"
- "quota exceeded"
- "429"
- "too many requests"
```

### 쿨다운 시간

```yaml
aider:
  quota_exceeded: 600s   # 10분
  rate_limit: 60s        # 1분
  default: 120s          # 2분
```

---

## 🔗 관련 문서

- **CLI Reference**: `../../.nco-workspace/docs/cli-ai/AIDER-CLI-REFERENCE.md`
- **NCO 통합 가이드**: `../../.nco-workspace/docs/cli-ai/AIDER-NCO-INTEGRATION.md`
- **설정 파일**: `../../.nco-workspace/config/cli-ai/aider-config.json`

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

---

## 🔄 NCO Fallback 체인

```yaml
aider_fallback:
  primary: aider
  fallback_order:
    - claude-code   # 유사한 코드 생성 능력
    - gemini        # 다중 파일 처리
    - codex         # 코드 전문성
```

---

**Last Updated:** 2025-12-31
**Version:** 1.1.0
**Status:** ENFORCED
**Backend:** Gemini API (gemini/gemini-2.5-flash via litellm)
