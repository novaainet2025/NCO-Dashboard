# MANDATORY-SUBAGENT-COLLABORATION-RULES.md

## 서브에이전트 및 협력 작업 필수 규칙

**버전:** 1.0.0
**최종 수정:** 2025-12-24
**상태:** MANDATORY (절대 필수)
**위반 시:** P0 이슈 등록, 작업 무효화, 재작업 필수

---

## 🚨🚨🚨 핵심 규칙 (ABSOLUTE RULES) 🚨🚨🚨

### 규칙 1: 협력 필수 상황

**다음 상황에서는 반드시 NCO AI 협력 모드를 사용해야 합니다:**

| 상황 | 필수 모드 | 최소 AI | 단독 작업 |
|------|----------|---------|----------|
| 복잡한 작업 | Parallel / Discussion | 2+ | ⛔ 금지 |
| 실수한 작업 | Parallel + 검증 | 2+ | ⛔ 금지 |
| 많은 양 처리 | Parallel (분할) | 2+ | ⛔ 금지 |
| 반복되는 버그/에러 | Discussion / Consensus | 2+ | ⛔ 금지 |
| 아키텍처 결정 | Consensus | 3+ | ⛔ 금지 |
| 코드 리뷰 | Discussion | 2+ | ⛔ 금지 |

### 규칙 2: 단일 모드 시 서브에이전트 필수

**Individual 모드로 작업할 때는 반드시 서브에이전트를 사용해야 합니다:**

```
✅ 복잡한 작업 → 즉시 서브에이전트로 분할
✅ 탐색/조사 → Explore 에이전트 사용
✅ 계획 수립 → Plan 에이전트 사용
✅ 병렬 가능한 작업 → 동시 다중 에이전트 실행
✅ 독립적 작업 → 백그라운드 에이전트 활용

❌ 서브에이전트 미사용 = 효율성 저하 = 규칙 위반
```

---

## 📋 상황별 상세 규칙

### 1. 복잡한 작업 (Complex Tasks)

**정의:** 3개 이상의 파일 수정, 여러 시스템 연동, 새로운 기능 구현

**필수 조치:**
```bash
# 방법 1: NCO 병렬 모드
/nco-parallel "복잡한 작업 설명"

# 방법 2: NCO 토론 모드
/nco-discussion "작업 접근 방식 논의"
```

**금지 사항:**
```
❌ 혼자서 전체 작업 시도
❌ 계획 없이 바로 구현 시작
❌ 다른 AI 의견 없이 결정
```

### 2. 실수한 작업 (Failed Tasks)

**정의:** 이전 시도가 실패하거나 버그가 발생한 경우

**필수 조치:**
```bash
# 1. 병렬로 원인 분석
/nco-parallel "실패 원인 분석: [작업 설명]"

# 2. 검증을 위한 토론
/nco-discussion "해결 방안 검토 및 검증"
```

**금지 사항:**
```
❌ 같은 방식으로 재시도
❌ 원인 분석 없이 수정
❌ 단독으로 "수정 완료" 선언
```

### 3. 많은 양 처리 (Large Volume Tasks)

**정의:** 10개 이상 파일, 반복 작업, 대규모 리팩토링

**필수 조치:**
```bash
# 작업 분할 후 병렬 처리
/nco-parallel "파일 1-10 처리"
/nco-parallel "파일 11-20 처리"

# 또는 서브에이전트 분할
Task(subagent_type: "general-purpose", prompt: "파일 그룹 A 처리")
Task(subagent_type: "general-purpose", prompt: "파일 그룹 B 처리")
```

**금지 사항:**
```
❌ 순차적으로 하나씩 처리
❌ 분할 없이 전체 처리 시도
```

### 4. 반복되는 버그/에러 (Recurring Issues)

**정의:** 동일 또는 유사한 문제가 2회 이상 발생

**필수 조치:**
```bash
# 1. 토론으로 근본 원인 분석
/nco-discussion "반복 에러 근본 원인 분석"

# 2. 합의로 해결 방안 결정
/nco-consensus "최종 해결 방안 결정"
```

**금지 사항:**
```
❌ 같은 패치 반복 적용
❌ "이번엔 될 거야" 식의 시도
❌ 혼자서 원인 추측
```

---

## 🔧 서브에이전트 활용 규칙

### 필수 사용 케이스

| 작업 유형 | 필수 에이전트 | 이유 |
|-----------|---------------|------|
| 코드베이스 탐색 | `Explore` | 넓은 범위 빠른 스캔 |
| 구현 계획 수립 | `Plan` | 체계적 접근 보장 |
| 복잡한 조사 | `general-purpose` | 멀티스텝 자동화 |
| 문서 검색 | `claude-code-guide` | 정확한 정보 |

### 병렬 에이전트 실행

**동시 실행 가능:**
```typescript
// 병렬 탐색 예시
Task({ subagent_type: "Explore", prompt: "src/lib/ 탐색" })
Task({ subagent_type: "Explore", prompt: "src/components/ 탐색" })
Task({ subagent_type: "Explore", prompt: "src/hooks/ 탐색" })
```

**백그라운드 실행:**
```typescript
// 긴 작업 백그라운드 처리
Task({
  subagent_type: "general-purpose",
  prompt: "전체 코드베이스 분석",
  run_in_background: true
})
```

---

## 🚨 위반 시 처리

### 심각도별 처리

| 위반 유형 | 심각도 | 처리 |
|-----------|--------|------|
| 복잡한 작업 단독 시도 | P0 | 즉시 재작업 (협력 모드) |
| 반복 에러 단독 처리 | P0 | 즉시 토론 모드 전환 |
| 대량 작업 분할 안함 | P1 | 병렬 모드 재시작 |
| 서브에이전트 미사용 | P2 | 효율성 저하 보고 + 재작업 |

### 자동 감지 항목

NCO 시스템이 자동으로 감지:
- 복잡한 작업을 Individual 모드로 처리
- 동일 에러 2회 이상 발생 후 단독 재시도
- 10개 이상 파일 순차 처리
- 서브에이전트 없이 30분 이상 단독 작업

---

## 📝 올바른 작업 흐름 예시

### 예시 1: 복잡한 기능 구현

```
1. /nco-parallel "기능 X 구현 방법 분석"
   → 여러 AI가 동시에 접근 방법 제안

2. /nco-discussion "최적 접근 방법 토론"
   → AI 간 토론으로 최선의 방법 결정

3. 작업 분할 후 병렬 구현
   → Task(subagent_type: "general-purpose", prompt: "컴포넌트 A 구현")
   → Task(subagent_type: "general-purpose", prompt: "컴포넌트 B 구현")

4. /nco-discussion "코드 리뷰"
   → AI 간 상호 리뷰
```

### 예시 2: 반복 버그 수정

```
1. /nco-discussion "버그 근본 원인 분석"
   → 여러 AI가 다른 관점에서 분석

2. /nco-consensus "해결 방안 합의"
   → 최선의 해결책 결정

3. 수정 후 검증
   → /nco-parallel "수정 검증 - 각 AI가 다른 테스트 수행"
```

---

## 📚 관련 문서

- `CLAUDE.md` - 메인 규칙 파일
- `.nco-rules/MANDATORY-AI-COLLABORATION-RULES.md` - AI 협력 상세 규칙
- `.nco-rules/MANDATORY-HONEST-REPORTING-RULES.md` - 정직한 보고 규칙
- `.nco-workspace/issue-log.json` - 이슈 로그 (위반 시 자동 등록)

---

## 📢 모든 AI에게 알림

**이 규칙은 다음 AI에게 적용됩니다:**
- Claude Code
- Gemini
- Codex
- Ollama
- Copilot
- Cursor Agent

**규칙 확인 방법:**
```bash
# NCO API로 규칙 확인
curl http://localhost:6200/api/rules/collaboration

# 또는 파일 직접 읽기
cat .nco-rules/MANDATORY-SUBAGENT-COLLABORATION-RULES.md
```

---

**최종 수정:** 2025-12-24
**버전:** 1.0.0
**상태:** ENFORCED (시행 중)
