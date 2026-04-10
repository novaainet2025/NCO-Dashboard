# NCO 커맨더 계층 구조


## 사용 예시

```bash
# 그냥 실행 - 커맨더 계층 구조를 표시합니다
/nco-commander

# 커맨더 모드로 작업을 시작할 수도 있습니다
/nco-commander "마이크로서비스 아키텍처 설계"
```

> **옵션 선택** - 인자 없이 실행하면 계층 구조를 표시합니다. 작업을 입력하면 커맨더 모드로 진행합니다.

NCO의 커맨더 계층 구조와 역할을 정의합니다.

## Hierarchy Structure

```
┌─────────────────────────────────────────────────┐
│              Supreme Commander                   │
│           (User / Human Operator)                │
└─────────────────────┬───────────────────────────┘
                      │
┌─────────────────────▼───────────────────────────┐
│            Chief Conductor                       │
│         (claude-code as primary)                 │
│   - 전체 작업 조율                               │
│   - AI 디스패치 결정                             │
│   - 결과 통합 및 보고                            │
└─────────────────────┬───────────────────────────┘
                      │
        ┌─────────────┼─────────────┐
        │             │             │
┌───────▼───┐  ┌──────▼──────┐  ┌───▼───────┐
│ Commander │  │  Commander  │  │ Commander │
│  (gemini) │  │  (opencode) │  │  (aider)  │
│   코드생성│  │   범용/탐색 │  │  코드편집 │
└───────────┘  └─────────────┘  └───────────┘
```

## Roles & Responsibilities

### Supreme Commander (User)
- 최종 결정권
- 작업 요청 및 승인
- 방향 설정

### Chief Conductor (claude-code)
- **역할**: 전체 작업 조율자
- **책임**:
  - 작업 분석 및 분배
  - AI 선택 및 디스패치
  - 결과 통합
  - 품질 보증
- **권한**:
  - 모든 AI에 작업 할당
  - 작업 우선순위 결정
  - 협업 모드 선택

### Commanders (각 AI Provider)
| Commander | 전문 분야 | 위임 가능 작업 |
|-----------|----------|---------------|
| gemini | 코드 생성, 문서화 | 구현, 문서 작성 |
| opencode | 범용, 탐색 | 복잡한 작업, 탐색 |
| aider | 코드 편집 | 리팩토링, 수정 |
| codex | 코드 생성 | 새 기능 구현 |
| cursor-agent | IDE 통합 | UI/UX 작업 |
| copilot | 자동완성 | 반복 작업 |
| ollama | 로컬 처리 | 오프라인 작업 |

## Command Chain

### 작업 흐름
1. User → Chief Conductor: 작업 요청
2. Chief Conductor: 작업 분석 및 분배 결정
3. Chief Conductor → Commanders: 작업 할당
4. Commanders: 작업 수행
5. Commanders → Chief Conductor: 결과 보고
6. Chief Conductor → User: 통합 결과 보고

### 에스컬레이션
- Commander가 해결 못함 → Chief Conductor에 에스컬레이션
- Chief Conductor가 해결 못함 → User에 질문

## Usage

```bash
# 커맨더 계층 확인
/nco-commander

# 특정 커맨더에 작업 할당
/nco-task gemini "implement feature X"

# Chief Conductor 모드
/nco-conductor "orchestrate complex task"

# 협업 모드 (여러 커맨더)
/nco-parallel "review code" --providers gemini,aider,claude-code
```

## Coordination Rules

### 충돌 해결
1. Chief Conductor가 중재
2. 다수결 또는 consensus 모드 사용
3. 해결 불가 시 User에 에스컬레이션

### 작업 분배 원칙
- 전문성 기반 배정
- 부하 분산
- Rate limit 고려
- 실시간 가용성 확인

## Related Commands

- `/nco-conductor` - Chief Conductor 자동 디스패치
- `/nco-hive` - 하이브 모드
- `/nco-discussion` - 토론 모드
- `/nco-consensus` - 합의 모드
- `/nco-parallel` - 병렬 작업
- `/nco-task` - 단일 작업

## Related Files

- `.nco-rules/MANDATORY-COMMANDER-HIERARCHY-RULES.md` - 전체 규칙
- `.nco-rules/NCO-CHIEF-CONDUCTOR-RULES.md` - 컨덕터 규칙
- `.nco-rules/AI-SELECTION-CRITERIA.md` - AI 선택 기준
