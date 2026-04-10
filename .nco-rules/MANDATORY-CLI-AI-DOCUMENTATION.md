# 🚨 MANDATORY: CLI AI 문서 필수 확인 규칙

> **우선순위**: 🔴 CRITICAL - 최우선
> **적용 대상**: 모든 CLI AI (codex, claude-code, copilot, ollama, cursor-agent)
> **규칙 버전**: 2.0.0
> **생성일**: 2025-01-13
> **최종 수정**: 2025-12-24

---

## 🚨🚨🚨 P0-CRITICAL: 협력 및 서브에이전트 필수 규칙 (2025-12-24 추가)

> **📄 필수 문서**: `.nco-rules/MANDATORY-SUBAGENT-COLLABORATION-RULES.md`
> **📄 협력 규칙**: `.nco-rules/MANDATORY-AI-COLLABORATION-RULES.md` (v2.0.0)

### 협력 필수 상황 (MANDATORY COLLABORATION)

| 상황 | 필수 모드 | 단독 작업 |
|------|----------|----------|
| 복잡한 작업 | `/nco-parallel` 또는 `/nco-discussion` | ⛔ 절대 금지 |
| 실수한 작업 | `/nco-parallel` + 검증 | ⛔ 절대 금지 |
| 많은 양 처리 | `/nco-parallel` (분할) | ⛔ 절대 금지 |
| 반복 버그/에러 | `/nco-discussion` 또는 `/nco-consensus` | ⛔ 절대 금지 |
| 아키텍처 결정 | `/nco-consensus` (3+ AI) | ⛔ 절대 금지 |

### 단일 모드 시 서브에이전트 필수

| 작업 유형 | 필수 서브에이전트 |
|-----------|------------------|
| 코드베이스 탐색 | `Explore` 에이전트 |
| 계획 수립 | `Plan` 에이전트 |
| 복잡한 조사 | `general-purpose` 에이전트 |
| 문서 검색 | `claude-code-guide` 에이전트 |

**⚠️ 서브에이전트 미사용 = 효율성 저하 = 규칙 위반 → P2 이슈 등록**

### 위반 시 처리

```
🚨 복잡한 작업 단독 시도 → P0 이슈 + 즉시 재작업 (협력 모드)
🚨 반복 에러 단독 처리 → P0 이슈 + 즉시 토론 모드 전환
🚨 대량 작업 분할 안함 → P1 이슈 + 병렬 모드 재시작
⚠️ 서브에이전트 미사용 → 효율성 저하 보고 + 재작업
```

---

## 🚨 P0-CRITICAL: 거짓보고 방지 디버깅 규칙

> **📄 필수 문서**: `.nco-rules/MANDATORY-DEBUGGING-RULES.md`
> **📢 알림 문서**: `.nco-rules/AI-BROADCAST-ALERT.md`
> **관련 이슈**: `process-1766407000001-false-report-critical`

### 절대 금지 사항

| 금지 행위 | 설명 |
|----------|------|
| ❌ 패턴 매칭만으로 완료 보고 | `grep -c "pattern"` → 0 = "수정됨" 보고 금지 |
| ❌ 코드 수정만으로 해결 보고 | 코드 변경 = "문제 해결" 보고 금지 |
| ❌ 브라우저 테스트 없이 UI 완료 | 실제 테스트 없이 UI 수정 완료 보고 금지 |

### 필수 검증 프로세스

```
1. 코드 수정 → 2. 빌드 확인 → 3. 실제 테스트 → 4. 사용자 관점 확인 → 5. 완료 보고
```

**⚠️ 위반 시 P0 이슈로 즉시 등록됩니다.**

---

## ⚠️ 절대 규칙 (ABSOLUTE MANDATORY)

### 모든 CLI AI는 작업 시작 전 반드시 다음 문서를 확인해야 합니다:

1. **자신의 CLI Reference 문서** (필수)
2. **자신의 NCO 통합 가이드** (필수)
3. **자신의 규칙 문서** (필수)
4. **자신의 설정 파일** (필수)

---

## 📋 문서 위치 (MANDATORY READING)

### Codex CLI

**반드시 확인할 문서:**
1. `.nco-workspace/docs/cli-ai/CODEX-CLI-REFERENCE.md` ✅ 필수
2. `.nco-workspace/docs/cli-ai/CODEX-NCO-INTEGRATION.md` ✅ 필수
3. `.nco-workspace/docs/cli-ai/CODEX-RATE-LIMIT.md` ✅ 필수 (Rate Limit 체크)
4. `.nco-rules/cli-ai/CODEX-RULES.md` ✅ 필수
5. `.nco-workspace/config/cli-ai/codex-config.json` ✅ 필수

### Claude Code CLI

**반드시 확인할 문서:**
1. `.nco-workspace/docs/cli-ai/CLAUDE-CODE-CLI-REFERENCE.md` ✅ 필수
2. `.nco-workspace/docs/cli-ai/CLAUDE-CODE-NCO-INTEGRATION.md` ✅ 필수
3. `.nco-workspace/docs/cli-ai/CLAUDE-CODE-RATE-LIMIT.md` ✅ 필수 (Rate Limit 체크)
4. `.nco-rules/cli-ai/CLAUDE-CODE-RULES.md` ✅ 필수
5. `.nco-workspace/config/cli-ai/claude-code-config.json` ✅ 필수

### Copilot CLI

**반드시 확인할 문서:**
1. `.nco-workspace/docs/cli-ai/COPILOT-CLI-REFERENCE.md` ✅ 필수
2. `.nco-workspace/docs/cli-ai/COPILOT-NCO-INTEGRATION.md` ⚠️ 기본 구조
3. `.nco-workspace/docs/cli-ai/COPILOT-RATE-LIMIT.md` ✅ 필수 (Rate Limit 체크)
4. `.nco-rules/cli-ai/COPILOT-RULES.md` ⚠️ 기본 구조 필요
5. `.nco-workspace/config/cli-ai/copilot-config.json` ✅ 필수

### Ollama CLI

**반드시 확인할 문서:**
1. `.nco-workspace/docs/cli-ai/OLLAMA-CLI-REFERENCE.md` ✅ 필수
2. `.nco-workspace/docs/cli-ai/OLLAMA-NCO-INTEGRATION.md` ⚠️ 기본 구조
3. `.nco-workspace/docs/cli-ai/OLLAMA-RATE-LIMIT.md` ✅ 필수 (Rate Limit 체크)
4. `.nco-rules/cli-ai/OLLAMA-RULES.md` ⚠️ 기본 구조 필요
5. `.nco-workspace/config/cli-ai/ollama-config.json` ✅ 필수

### Cursor CLI

**반드시 확인할 문서:**
1. `.nco-workspace/docs/cli-ai/CURSOR-CLI-REFERENCE.md` ✅ 필수
2. `.nco-workspace/docs/cli-ai/CURSOR-NCO-INTEGRATION.md` ℹ️ 제한적 통합
3. `.nco-rules/cli-ai/CURSOR-RULES.md` ℹ️ 제한적 통합
4. 설정 파일 없음 (IDE CLI)

---

## 🔍 확인 절차 (MANDATORY CHECKLIST)

### 작업 시작 전 필수 확인 사항

- [ ] **1단계**: 자신의 CLI Reference 문서 읽기
  - CLI 명령어 및 옵션 이해
  - 사용 예시 확인
  - 특징 및 특성 파악

- [ ] **2단계**: 자신의 NCO 통합 가이드 읽기
  - NCO Worker 통합 방법 이해
  - 실행 패턴 확인
  - 보안 고려사항 확인

- [ ] **3단계**: 자신의 Rate Limit 문서 읽기 ⚠️ **CRITICAL**
  - Rate Limit 정책 이해
  - Rate Limit 체크 방법 확인
  - 쿨다운 시간 확인
  - 에러 메시지 패턴 확인

- [ ] **4단계**: 자신의 규칙 문서 읽기
  - 절대 규칙 확인
  - 권장 규칙 확인
  - 금지 사항 확인

- [ ] **5단계**: 자신의 설정 파일 확인
  - 기본 옵션 확인
  - NCO 통합 설정 확인
  - 보안 설정 확인

- [ ] **6단계**: Rate Limit 상태 확인 ⚠️ **CRITICAL**
  - Rate Limit 체크 실행
  - 쿨다운 시간 확인
  - 대체 AI 확인 (Rate Limited인 경우)

- [ ] **7단계**: 이해도 확인
  - 자신의 CLI 사용법 이해했는지 확인
  - NCO 통합 방법 이해했는지 확인
  - Rate Limit 체크 방법 이해했는지 확인
  - 규칙 준수 방법 이해했는지 확인

---

## ✅ 이해도 확인 방법

### 자가 확인 질문

1. **CLI 사용법**
   - 자신의 CLI 기본 명령어는 무엇인가?
   - 비대화형 실행 옵션은 무엇인가?
   - JSON 출력 옵션은 무엇인가?

2. **NCO 통합**
   - NCO Worker에서 실행하는 기본 패턴은 무엇인가?
   - 필수 옵션은 무엇인가?
   - 보안 고려사항은 무엇인가?

3. **Rate Limit 체크** ⚠️ **CRITICAL**
   - 자신의 AI의 Rate Limit 정책은 무엇인가?
   - Rate Limit 체크 방법은 무엇인가?
   - 기본 쿨다운 시간은 얼마인가?
   - Rate Limit 에러 메시지 패턴은 무엇인가?

4. **규칙 준수**
   - 절대 규칙은 무엇인가?
   - 금지 사항은 무엇인가?
   - 권장 사항은 무엇인가?

### 검증 스크립트 실행

```bash
# 자신의 CLI 이해도 확인
./scripts/verify-cli-ai-understanding.sh <cli-name>
```

---

## 🚫 금지 사항

### 문서 확인 없이 작업 시작 금지

- ❌ CLI Reference 문서 확인 없이 CLI 사용 금지
- ❌ NCO 통합 가이드 확인 없이 NCO 통합 시도 금지
- ❌ **Rate Limit 문서 확인 없이 작업 시작 금지** ⚠️ **CRITICAL**
- ❌ 규칙 문서 확인 없이 작업 진행 금지
- ❌ 설정 파일 확인 없이 기본값 사용 금지

### Rate Limit 체크 없이 작업 시작 금지 ⚠️ **CRITICAL**

- ❌ Rate Limit 상태 확인 없이 작업 시작 금지
- ❌ Rate Limit 체크 없이 API 호출 금지
- ❌ Rate Limit 에러 무시 금지
- ❌ 모든 AI에 동일한 쿨다운 시간 적용 금지

### 규칙 위반 금지

- ❌ 각 CLI의 절대 규칙 위반 금지
- ❌ 보안 규칙 위반 금지
- ❌ 금지된 옵션 사용 금지

---

## 📊 검증 방법

### 자동 검증

```bash
# 모든 CLI AI 문서 확인
./scripts/test-cli-ai-integration.sh

# 특정 CLI 이해도 확인
./scripts/verify-cli-ai-understanding.sh codex
```

### 수동 검증

각 CLI AI는 작업 시작 전 다음을 확인해야 합니다:

1. 문서 존재 여부 확인
2. 문서 내용 이해 확인
3. 규칙 준수 방법 확인
4. 설정 파일 확인

---

## 🔗 관련 문서

- **통합 요약**: `.nco-workspace/docs/CLI-AI-INTEGRATION-SUMMARY.md`
- **완료 보고서**: `.nco-workspace/docs/CLI-AI-INTEGRATION-COMPLETE.md`
- **검증 체크리스트**: `.nco-workspace/docs/CLI-AI-VERIFICATION-CHECKLIST.md`
- **이슈 로그**: `.nco-workspace/issue-log.json`

---

## ⚠️ 중요 사항

**이 규칙은 절대적이며 위반 시 작업이 실패할 수 있습니다.**

모든 CLI AI는 작업 시작 전 반드시 자신의 문서를 확인하고 이해해야 합니다.

**규칙 위반 시 즉시 작업 중단 및 문서 재확인 필수**

---

**규칙 적용일**: 2025-01-13  
**규칙 버전**: 1.0.0  
**상태**: ✅ 활성화됨
