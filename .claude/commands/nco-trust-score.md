---
description: 마지막 응답의 신뢰도 점수 분석
---

# /nco-trust-score - Trust Score Analysis


## 사용 예시

```bash
# 그냥 실행 - 마지막 응답의 신뢰도를 분석합니다
/nco-trust-score
```

> **옵션 없음** - 4개 레이어(출처 30%, 사실 정확도 40%, 이력 20%, 일관성 10%)로 신뢰도 점수를 산출합니다.

마지막 응답의 신뢰도 점수를 분석합니다. 검증된 주장과 미검증 주장을 분류하고, 4-Layer 모델에 따른 점수를 산출합니다.

**사용법**: `/nco-trust-score`

## EXECUTION INSTRUCTIONS

이전 응답(또는 `$ARGUMENTS`로 지정된 내용)을 분석하여 신뢰도 점수를 산출합니다.

### Step 1: 주장 추출

이전 응답에서 검증 가능한 주장을 모두 추출합니다:

- 파일 경로 참조 (예: "src/lib/utils.ts에 있다")
- 함수/클래스 참조 (예: "fetchData() 함수를 사용한다")
- API 참조 (예: "/api/health 엔드포인트")
- 동작 주장 (예: "빌드가 성공한다")
- 설정/상태 주장 (예: "Redis가 실행 중이다")

### Step 2: 각 주장 검증

추출된 각 주장을 도구로 검증합니다:

```
파일 참조 -> Glob으로 존재 확인
함수 참조 -> Grep으로 존재 확인
API 참조 -> curl로 응답 확인
빌드 주장 -> tsc --noEmit 실행
상태 주장 -> 해당 서비스 ping
```

### Step 3: 점수 산출

4-Layer Trust Score 모델로 점수를 산출합니다:

| Component | Weight | Scoring |
|-----------|--------|---------|
| **Provenance** (출처) | 30% | Tool-verified=100, Session=80, Memory=40, Speculation=10 |
| **Fact Accuracy** (정확도) | 40% | (검증된 주장 / 전체 주장) * 100 |
| **Historical** (이력) | 20% | 이전 세션 정확도 (기본 75) |
| **Consistency** (일관성) | 10% | 주장 간 모순 여부 (모순 없으면 100) |

### Step 4: 결과 보고

```markdown
## Trust Score Report

### Overall Score: [점수]/100 ([Level])

| Level | Range | Status |
|-------|-------|--------|
| Trusted | 90-100 | Fully reliable |
| Acceptable | 70-89 | Conditionally reliable |
| Questionable | 50-69 | Needs verification |
| Unreliable | 30-49 | Do not use |
| Rejected | 0-29 | Discard |

### Claim Analysis

| # | Claim | Verified | Score | Tool Used |
|---|-------|----------|-------|-----------|
| 1 | [주장] | YES/NO | [점수] | [도구] |
| 2 | [주장] | YES/NO | [점수] | [도구] |

### Score Breakdown

| Component | Weight | Score | Weighted |
|-----------|--------|-------|----------|
| Provenance | 30% | [x] | [x*0.3] |
| Fact Accuracy | 40% | [x] | [x*0.4] |
| Historical | 20% | [x] | [x*0.2] |
| Consistency | 10% | [x] | [x*0.1] |
| **Total** | 100% | | **[합계]** |

### Improvement Suggestions
- [미검증 주장 검증 방법]
- [신뢰도 향상을 위한 행동]
```

## Trust Score Levels

- **90+** (Trusted): 보고 가능, 출처 명시만 하면 됨
- **70-89** (Acceptable): 조건부 보고, 미검증 부분 반드시 명시
- **50-69** (Questionable): 추가 검증 필수, 보고 보류 권장
- **30-49** (Unreliable): 보고 금지, 전면 재검증 필요
- **0-29** (Rejected): 응답 폐기, 새로운 접근 필요
