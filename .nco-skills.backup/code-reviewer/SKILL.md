---
name: code-reviewer
description: Perform comprehensive code reviews with best practices and detailed feedback
category: development
version: 1.0.0
author: NCO Team
license: Apache-2.0
triggers: review|code|리뷰|검토|분석
---

# Code Reviewer Skill

이 Skill을 사용하여 코드를 전문적으로 리뷰합니다.

## When to Use This Skill

다음과 같은 경우에 이 Skill을 활성화하세요:

- 코드 리뷰 요청을 받았을 때
- Pull Request 검토 시
- 코드 품질 개선이 필요할 때
- 베스트 프랙티스 준수 여부 확인 시

## Code Review Framework

### 1. 코드 구조 분석

- **모듈화**: 함수/모듈이 단일 책임 원칙을 따르는가?
- **계층 구조**: 적절한 추상화 레벨이 유지되는가?
- **의존성**: 순환 의존성이 없는가?

### 2. 코드 품질 체크리스트

**가독성**:
- [ ] 변수/함수 이름이 명확하고 의미를 전달하는가?
- [ ] 코드가 자기 설명적인가?
- [ ] 주석이 필요한 복잡한 로직에만 사용되었는가?

**유지보수성**:
- [ ] 중복 코드가 제거되었는가? (DRY 원칙)
- [ ] 하드코딩된 값이 상수로 정의되었는가?
- [ ] 매직 넘버가 없는가?

**견고성**:
- [ ] 에러 핸들링이 적절한가?
- [ ] Edge case가 고려되었는가?
- [ ] Input validation이 수행되는가?

**성능**:
- [ ] 불필요한 연산이 없는가?
- [ ] 효율적인 자료구조를 사용하는가?
- [ ] N+1 쿼리 같은 성능 문제가 없는가?

**보안**:
- [ ] SQL Injection, XSS 등 보안 취약점이 없는가?
- [ ] 민감한 정보가 로그에 노출되지 않는가?
- [ ] 적절한 권한 검사가 수행되는가?

### 3. 리뷰 출력 형식

다음 형식으로 리뷰를 작성하세요:

```markdown
# Code Review: [파일명]

## Summary
- **Overall Rating**: ⭐⭐⭐⭐⭐ (5점 만점)
- **Key Issues Found**: [숫자]개
- **Strengths**: [주요 장점 요약]
- **Areas for Improvement**: [개선 필요 사항 요약]

## Detailed Analysis

### 1. Structure & Architecture
[구조 분석 내용]

### 2. Code Quality Issues

#### Critical Issues (Must Fix)
- ❌ **[Issue 1]**: [설명]
  - **Location**: `file.sh:line 42`
  - **Problem**: [문제점]
  - **Suggestion**: [해결 방안]

#### Moderate Issues (Should Fix)
- ⚠️ **[Issue 2]**: [설명]

#### Minor Issues (Nice to Have)
- 💡 **[Issue 3]**: [설명]

### 3. Best Practices

✅ **Good Practices Observed**:
- [잘된 부분 1]
- [잘된 부분 2]

❌ **Best Practices Not Followed**:
- [개선할 부분 1]
- [개선할 부분 2]

### 4. Specific Recommendations

1. **[Recommendation 1]**
   - Why: [이유]
   - How: [구현 방법]
   - Example:
     ```bash
     # Before
     [기존 코드]

     # After
     [개선된 코드]
     ```

2. **[Recommendation 2]**
   - ...

## Testing Recommendations

- [ ] [테스트 항목 1]
- [ ] [테스트 항목 2]

## Security Checklist

- [ ] [보안 체크 1]
- [ ] [보안 체크 2]

## Conclusion

[종합 의견 및 다음 단계 제안]
```

## Examples

### Example 1: Reviewing a Shell Script

**Input**: "Review lib/redis-client.sh"

**Output**:
```markdown
# Code Review: lib/redis-client.sh

## Summary
- **Overall Rating**: ⭐⭐⭐⭐☆ (4/5)
- **Key Issues Found**: 3개 (1 critical, 2 moderate)
- **Strengths**: 잘 구조화된 함수, 명확한 에러 처리
- **Areas for Improvement**: Input validation 강화 필요

## Detailed Analysis

### 1. Structure & Architecture

✅ **Strengths**:
- Redis 명령어를 잘 추상화한 `redis_cmd` 함수
- Docker exec를 통한 일관된 접근 방식

⚠️ **Concerns**:
- 일부 함수가 너무 많은 책임을 가짐

### 2. Code Quality Issues

#### Critical Issues (Must Fix)
- ❌ **No input validation for Redis keys**
  - **Location**: `redis_cmd` function
  - **Problem**: 사용자 입력이 직접 Redis 명령어에 사용됨
  - **Suggestion**: Key name validation 추가
    ```bash
    validate_redis_key() {
        local key="$1"
        if [[ ! "$key" =~ ^[a-zA-Z0-9:_-]+$ ]]; then
            echo "Invalid key format" >&2
            return 1
        fi
    }
    ```

[... 나머지 리뷰 내용 ...]
```

### Example 2: Quick Review

**Input**: "Quick review of this function" + [code snippet]

**Output**: 간결한 형식으로 핵심 이슈만 지적

## Best Practices

1. **긍정적인 피드백도 포함**: 잘된 부분을 먼저 언급하여 건설적인 분위기 조성
2. **구체적인 코드 예시 제공**: "이렇게 하세요"가 아니라 실제 코드로 보여주기
3. **우선순위 구분**: Critical → Moderate → Minor로 분류
4. **실행 가능한 제안**: 추상적인 조언보다 구체적인 행동 계획 제시
5. **컨텍스트 고려**: 프로젝트의 기존 코딩 스타일과 일관성 유지
