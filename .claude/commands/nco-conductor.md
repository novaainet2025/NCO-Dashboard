# NCO 수석 지휘자 자동 디스패치


## 사용 예시

```bash
# 필수: 자동 디스패치할 작업을 입력합니다
/nco-conductor "성능 프로파일링 후 최적화해줘"

# Chief Conductor가 자동으로 최적의 AI를 선택합니다
/nco-conductor "이 버그를 분석하고 수정해줘"
```

> **필수 인자: 작업(문자열)** - 작업 복잡도를 분석하여 최적의 AI에게 자동 디스패치합니다.

Chief Conductor가 자동으로 작업을 적절한 AI에게 디스패치하는 모드입니다.

## Chief Conductor 역할

```
┌─────────────────────────────────────────┐
│         Chief Conductor                  │
│     (claude-code as orchestrator)        │
│                                          │
│  ┌─────────────────────────────────┐    │
│  │ 1. 작업 분석                     │    │
│  │ 2. 최적 AI 선택                  │    │
│  │ 3. 작업 디스패치                 │    │
│  │ 4. 결과 통합                     │    │
│  └─────────────────────────────────┘    │
└─────────────────────────────────────────┘
            │
            ▼
    ┌───────┴───────┐
    │               │
┌───▼───┐     ┌─────▼─────┐
│ AI #1 │     │   AI #2   │
└───────┘     └───────────┘
```

## Auto-Dispatch Rules

### 작업 유형별 자동 배정

| 작업 유형 | 우선 AI | 대안 AI |
|----------|---------|---------|
| 복잡한 추론 | claude-code | opencode |
| 코드 생성 | gemini | codex |
| 코드 리뷰 | claude-code | aider |
| 프론트엔드 | gemini | cursor-agent |
| 문서화 | gemini | claude-code |
| 빠른 탐색 | opencode | ollama |
| 버그 수정 | claude-code | aider |

### 자동 트리거 조건

| 조건 | 자동 실행 |
|------|----------|
| "architecture", "design" | `/nco-discussion` |
| "complex bug", "root cause" | `/nco-consensus` |
| 5+ 파일 변경 | `/nco-parallel` (코드 리뷰) |
| "security", "vulnerability" | `/nco-parallel gemini cursor-agent` |

## Usage

```bash
# 자동 디스패치 모드
/nco-conductor "implement user authentication"

# 특정 AI 강제 지정
/nco-conductor --force-ai claude-code "complex task"

# 병렬 디스패치
/nco-conductor --parallel "review all files in src/lib/"
```

## Dispatch Flow

1. **작업 수신**: Chief Conductor가 작업 요청 수신
2. **분석**: 작업 유형, 복잡도, 긴급도 분석
3. **AI 선택**: 최적의 AI 프로바이더 선택
4. **디스패치**: 선택된 AI에게 작업 전달
5. **모니터링**: 작업 진행 상황 모니터링
6. **결과 통합**: 결과를 수집하고 통합

## Selection Criteria

### Intelligence Score
| Provider | Score | 전문 분야 |
|----------|-------|----------|
| claude-code | 95 | 복잡한 추론, 아키텍처 |
| opencode | 90 | 범용, 75+ LLMs |
| gemini | 85 | 코드 생성, 문서화 |
| codex | 83 | 코드 생성 |
| aider | 82 | 코드 편집 |
| cursor-agent | 78 | IDE 통합 |
| copilot | 75 | 자동완성 |
| ollama | 70 | 로컬 처리 |

### 고려 요소
- 작업 복잡도
- AI 전문 분야
- 현재 가용성 (rate limit)
- 응답 속도 요구사항

## Rate Limit Handling

Chief Conductor는 rate limit을 자동으로 처리합니다:

1. **감지**: AI의 rate limit 상태 확인
2. **전환**: 대안 AI로 자동 전환
3. **알림**: 사용자에게 전환 알림
4. **복구**: rate limit 해제 시 원래 AI로 복귀

## Related Commands

- `/nco-commander` - 커맨더 계층
- `/nco-hive` - 하이브 모드
- `/nco-parallel` - 병렬 작업
- `/nco-task` - 단일 AI 작업

## Related Files

- `.nco-rules/MANDATORY-CHIEF-CONDUCTOR-AUTO-DISPATCH.md` - 전체 규칙
- `.nco-rules/NCO-CHIEF-CONDUCTOR-RULES.md` - 컨덕터 규칙
- `.nco-rules/AI-SELECTION-CRITERIA.md` - AI 선택 기준
