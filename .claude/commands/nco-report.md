---
description: 사용된 도구/스킬/플러그인 전체 리포트 및 실행 가능한 가이드
---

# /nco-report - Enhanced Session Report


## 사용 예시

```bash
# 그냥 실행 - 현재 세션의 전체 리포트를 생성합니다
/nco-report
```

> **옵션 없음** - 사용된 도구, 스킬, 플러그인, 검증 상태, 다음 단계를 종합하여 리포트를 생성합니다.

세션에서 사용된 모든 도구, 스킬, 플러그인을 보고하고 액션 가능한 다음 단계를 제시합니다.

**사용법**: `/nco-report`

## EXECUTION INSTRUCTIONS

현재 세션의 전체 활동을 분석하여 종합 리포트를 생성합니다.

### Step 1: 사용된 도구 수집

이 세션에서 사용한 모든 도구를 정리합니다:

**Claude Code 기본 도구:**
- Read, Write, Edit (파일 작업)
- Glob, Grep (검색)
- Bash (명령어 실행)
- Task (에이전트 위임)
- WebFetch, WebSearch (웹 검색)
- AskUserQuestion (사용자 질문)

**NCO 슬래시 명령어:**
- /nco-discussion, /nco-parallel, /nco-consensus 등

**MCP 서버:**
- playwright, context7, chrome-devtools, desktop-commander
- memory, filesystem, github

### Step 2: 작업 내역 정리

수행한 작업을 시간순으로 정리합니다:

| # | 작업 | 사용 도구 | 결과 |
|---|------|----------|------|
| 1 | [작업 내용] | [도구] | [성공/실패] |

### Step 3: 검증 상태 확인

보고한 모든 주장의 검증 상태를 확인합니다:

| # | 주장 | 검증 도구 | 상태 |
|---|------|----------|------|
| 1 | [주장] | [도구] | [검증됨/미검증] |

### Step 4: 종합 리포트 생성

```markdown
## NCO Session Report

### Session Summary
- **시작**: [세션 시작 시점]
- **주요 작업**: [1-2줄 요약]
- **수정된 파일**: [파일 목록]

### Tools Used
| Category | Tools | Count |
|----------|-------|-------|
| File Operations | Read, Write, Edit | [n] |
| Search | Glob, Grep | [n] |
| Execution | Bash | [n] |
| Agents | Task (Explore/Plan/Bash) | [n] |
| Web | WebFetch, WebSearch | [n] |
| MCP | [사용한 MCP 서버] | [n] |

### Skills/Commands Invoked
| Skill | Purpose | Result |
|-------|---------|--------|
| [/nco-*] | [목적] | [결과] |

### Verification Status
| Claim | Status | Evidence |
|-------|--------|----------|
| [주장] | Verified/Unverified | [근거] |

### Files Modified
| File | Action | Lines Changed |
|------|--------|---------------|
| [파일] | Created/Modified | [+n/-n] |

### Next Steps (Action Required)
1. **[액션 1]**: [구체적 설명]
   - 실행 명령어: `[명령어]`
2. **[액션 2]**: [구체적 설명]
   - 확인 방법: `[방법]`

### Missing/Incomplete Items
- [ ] [아직 완료되지 않은 항목]
- [ ] [추가 검증이 필요한 항목]

### Potential Issues
- [주의가 필요한 부분]
- [잠재적 문제]
```

## Output Requirements

1. **모든 도구 표시**: Read 1회라도 사용했으면 표시
2. **액션 가능한 다음 단계**: 사용자가 바로 실행할 수 있는 구체적 명령어 포함
3. **빠진 부분 명시**: 완료되지 않은 작업, 추가 검증이 필요한 항목
4. **잠재적 문제 경고**: 주의가 필요한 부분 선제적 안내
