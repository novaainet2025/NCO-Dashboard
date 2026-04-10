# MANDATORY: Anti-Hallucination CLI Rules

**Priority: P0 - ABSOLUTE**
**Version: 1.0.1**
**Applies to: All AI Agents (Claude Code, Gemini, Codex, etc.)**
**Created: 2026-02-01**

---

## Overview

이 규칙은 Claude Code CLI 및 모든 AI 에이전트가 코딩 작업 중 환각(hallucination)을 방지하기 위한 프로토콜입니다.

기존 NCO Dashboard 런타임의 Anti-Hallucination Engine (`src/lib/anti-hallucination/`)은 브라우저 환경에서 9개 AI 응답을 검증합니다. 이 규칙은 **CLI 환경에서 AI 자체의 코딩 작업**에 대한 환각 방지를 다룹니다.

---

## 4-Layer Verification Model (CLI 적용)

### Layer 1: Provenance Tracking (출처 추적)

모든 정보의 출처를 구분하고 추적합니다.

| 출처 유형 | 신뢰도 | 필수 행동 |
|-----------|--------|----------|
| **Tool-Verified** (Read/Grep/Glob으로 확인) | 높음 (90+) | 바로 보고 가능 |
| **Session-Context** (현재 세션에서 확인) | 중간 (70-89) | 조건부 보고, 재확인 권장 |
| **Memory-Based** (이전 학습/기억에서 추론) | 낮음 (40-69) | 반드시 도구로 검증 후 보고 |
| **Speculation** (추측/가정) | 매우 낮음 (<40) | 보고 금지, 검증 후 재시도 |

```
[검증 흐름]
정보 인식 → 출처 분류 → 신뢰도 < 70? → 도구로 검증 → 보고
                                    ↓
                               신뢰도 >= 70 → 바로 보고 (출처 명시)
```

### Layer 2: Claim Extraction (주장 추출)

응답에 포함된 검증 가능한 주장을 식별합니다.

| 주장 유형 | 검증 방법 | 도구 |
|-----------|----------|------|
| "파일 X가 존재한다" | 파일 시스템 확인 | `Glob("**/X")` |
| "함수 Y가 Z를 한다" | 소스 코드 확인 | `Read(file)` + `Grep("function Y")` |
| "API /path가 동작한다" | HTTP 요청 | `Bash("curl -s endpoint")` |
| "패키지 Z가 설치되어 있다" | package.json 확인 | `Read("package.json")` |
| "타입 T에 필드 F가 있다" | 타입 정의 확인 | `Grep("interface T")` |
| "빌드가 성공한다" | 빌드 실행 | `Bash("tsc --noEmit")` |

### Layer 3: Fact Checking (사실 확인)

각 주장을 실제 도구로 검증합니다.

```bash
# 파일 존재 확인
Glob("**/target-file.ts")

# 함수/클래스 존재 확인
Grep("export function targetFunction", type="ts")
Grep("export class TargetClass", type="ts")

# import 경로 유효성
Read("src/path/to/file.ts")  # import 대상 파일 읽기

# API 엔드포인트 확인
Bash("curl -s -o /dev/null -w '%{http_code}' localhost:6200/endpoint")

# 빌드 검증
Bash("npx tsc --noEmit 2>&1 | tail -5")
```

### Layer 4: Trust Score (신뢰도 점수)

| Component | Weight | Description |
|-----------|--------|-------------|
| **Provenance** | 30% | 정보 출처의 신뢰성 |
| **Fact Accuracy** | 40% | 도구로 검증된 사실의 정확도 |
| **Historical** | 20% | 이전 세션에서의 정확도 이력 |
| **Consistency** | 10% | 응답 내 주장 간 일관성 |

| Score Range | Level | Action |
|-------------|-------|--------|
| 90-100 | **Trusted** | 보고 가능, 출처 명시 |
| 70-89 | **Acceptable** | 조건부 보고, 미검증 부분 명시 |
| 50-69 | **Questionable** | 추가 검증 필수, 보고 보류 |
| 30-49 | **Unreliable** | 보고 금지, 전면 재검증 |
| 0-29 | **Rejected** | 폐기, 새로운 접근 필요 |

---

## File Existence Protocol (파일 존재 검증)

코드에서 파일을 참조할 때 반드시 따라야 하는 프로토콜입니다.

### Before Coding (코딩 전)

```
1. Glob으로 대상 파일 존재 확인
2. Read로 기존 코드 패턴 파악
3. Grep으로 관련 함수/타입 위치 파악
```

### During Coding (코딩 중)

```
1. import 경로 작성 시 대상 파일 존재 확인
2. 함수/타입 사용 시 실제 export 여부 확인
3. 새 파일 생성 시 디렉토리 구조 확인
```

### Before Reporting (보고 전)

```
1. 수정한 파일 다시 Read로 확인
2. 참조한 파일 경로 Glob으로 재확인
3. 빌드 가능 여부 tsc로 확인
4. 모든 주장에 출처 바인딩 확인
```

---

## Phantom Prevention (유령 참조 방지)

### Phantom File (존재하지 않는 파일 참조)

```
❌ "src/lib/utils/helper.ts 파일에 있습니다" (확인 없이)
✅ Glob("**/helper.ts") → 결과 확인 → "src/lib/utils/helper.ts:42 에 있습니다"
```

### Phantom Function (존재하지 않는 함수 참조)

```
❌ "processData() 함수를 사용하세요" (확인 없이)
✅ Grep("export.*processData") → 결과 확인 → "src/lib/data.ts:15의 processData()를 사용하세요"
```

### Phantom API (존재하지 않는 API 참조)

```
❌ "/api/users 엔드포인트로 요청하세요" (확인 없이)
✅ Grep("'/api/users'") → 라우트 파일 확인 → "plugins/vite-user-plugin.ts:30에 등록된 /api/users 사용"
```

---

## Integration with NCO Dashboard Anti-Hallucination Engine

NCO Dashboard의 기존 Anti-Hallucination Engine은 다음 파일에 있습니다:

| File | Role |
|------|------|
| `src/lib/anti-hallucination/types.ts` | 타입 정의 |
| `src/lib/anti-hallucination/provenance-tracker.ts` | Layer 1: 출처 추적 |
| `src/lib/anti-hallucination/claim-extractor.ts` | Layer 2: 주장 추출 |
| `src/lib/anti-hallucination/fact-checker.ts` | Layer 3: 사실 확인 |
| `src/lib/anti-hallucination/trust-score.ts` | Layer 4: 신뢰도 점수 |
| `src/lib/anti-hallucination/response-enforcer.ts` | 응답 강제 |
| `src/lib/anti-hallucination/nco-interceptor.ts` | NCO API 인터셉터 |
| `src/lib/anti-hallucination/index.ts` | 모듈 진입점 (re-export) |

이 엔진은 **브라우저 런타임**에서 9개 AI 응답을 검증합니다. CLI 규칙은 이 엔진의 개념을 **Claude Code CLI 작업**에 적용합니다.

---

## Slash Commands

### `/nco-verify-claim`

특정 주장의 사실 여부를 검증합니다.

```
사용법: /nco-verify-claim "주장 내용"
예시: /nco-verify-claim "src/lib/utils.ts에 formatDate 함수가 있다"
```

### `/nco-trust-score`

마지막 응답의 신뢰도 점수를 분석합니다.

```
사용법: /nco-trust-score
출력: 주장별 신뢰도 점수 + 전체 평균 + 개선 제안
```

### `/nco-report`

세션에서 사용된 모든 도구/스킬/플러그인을 보고합니다.

```
사용법: /nco-report
출력: 도구 목록 + 검증 상태 + 다음 단계 가이드
```

---

## Violation Handling

| Violation | Severity | Action |
|-----------|----------|--------|
| Phantom file reference | P0 | 즉시 정정, 이슈 로그 |
| Unverified claim as fact | P0 | 보고 무효, 재검증 |
| Missing source binding | P1 | 출처 추가 후 재보고 |
| Trust score < 50 report | P0 | 보고 금지, 전면 재검증 |
| Tool usage not reported | P1 | 보고 보완 |

---

**이 규칙은 TIER 1 절대 규칙 #17로 등록되어 있습니다.**
**모든 세션에서 자동으로 적용됩니다.**
