---
description: 최대 성능 모드 - 병렬 에이전트, 백그라운드 태스크, 심층 탐색 활성화
---

# Ultrawork Mode

## 사용 예시

```bash
# 필수: 작업 내용을 입력합니다
/ultrawork "전체 테스트를 실행하고 실패한 것을 수정해줘"
/ultrawork "인증 모듈을 리팩토링하고 타입 안전성을 강화해"
```

> **필수 인자: 작업(문자열)** - 병렬 에이전트, 백그라운드 태스크, 심층 탐색을 모두 활성화하는 최대 성능 모드입니다.

---

## Claude Code 실행 지시

이 명령어가 호출되면 다음을 **즉시 자동으로** 실행합니다. 사용자에게 확인을 묻지 않습니다.

### Phase 1: 작업 분석 및 태스크 생성

1. 사용자의 작업 요청을 분석하여 **독립적인 하위 태스크**로 분해
2. `TaskCreate`로 모든 하위 태스크 등록 (의존성 있으면 `addBlockedBy` 설정)
3. 각 태스크에 명확한 subject, description, activeForm 포함

### Phase 2: 병렬 심층 탐색 (Background)

다음 Explore 에이전트들을 **동시에 백그라운드로** 실행:

- **구조 탐색**: 관련 파일, 컴포넌트, 모듈 위치 파악
- **패턴 탐색**: 기존 코드 패턴, 컨벤션, import 경로 분석
- **의존성 탐색**: 영향받는 파일, 타입, 테스트 파악

```
Task(subagent_type="Explore", run_in_background=true) x 2~3개 병렬
```

### Phase 3: 병렬 구현

독립적인 태스크들을 **동시에** 처리:

- 서로 의존성 없는 태스크 → `Task` 도구로 **병렬 실행** (단일 메시지에 여러 Task 호출)
- 의존성 있는 태스크 → 선행 태스크 완료 후 순차 실행
- 각 에이전트는 `general-purpose` 또는 `Bash` subagent_type 사용

```
Task(subagent_type="general-purpose", run_in_background=true) x N개
```

### Phase 4: 검증 및 완료

1. 모든 태스크 완료 확인 (`TaskList`로 상태 체크)
2. TypeScript 빌드 검증: `tsc --noEmit`
3. 변경된 파일만 린트: `npx eslint [changed files]`
4. `TaskUpdate`로 모든 태스크 completed 처리
5. 결과 요약 보고

---

## 핵심 원칙

| 원칙 | 설명 |
|------|------|
| **최대 병렬화** | 독립적인 작업은 반드시 병렬로 실행. 순차 실행 금지 |
| **백그라운드 우선** | 탐색/분석은 `run_in_background=true`로 실행 |
| **자율 실행** | 사용자에게 중간 확인 묻지 않고 끝까지 실행 |
| **태스크 추적** | 모든 작업을 TaskCreate/TaskUpdate로 추적 |
| **품질 검증** | 완료 전 반드시 tsc + lint 통과 확인 |

## 실행 흐름 다이어그램

```
/ultrawork "작업"
    |
    +-- [Phase 1] 작업 분해 -> TaskCreate x N
    |
    +-- [Phase 2] 병렬 탐색 (background)
    |   +-- Explore: 구조 분석
    |   +-- Explore: 패턴 분석
    |   +-- Explore: 의존성 분석
    |
    +-- [Phase 3] 병렬 구현
    |   +-- Agent A: 태스크 1 (background)
    |   +-- Agent B: 태스크 2 (background)
    |   +-- Agent C: 태스크 3 (background)
    |
    +-- [Phase 4] 검증
        +-- tsc --noEmit
        +-- eslint (변경 파일만)
        +-- 결과 보고
```

## 관련 명령어

- `/nco-discussion` - 멀티AI 토론 (협업이 필요할 때)
- `/nco-parallel` - NCO 병렬 실행 (다른 AI 프로바이더 활용)
- `/nco-hive` - 하이브 모드 (9개 AI 통합)
