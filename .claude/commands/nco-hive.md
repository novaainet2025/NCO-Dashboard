# NCO 통합 AI 하이브 모드


## 사용 예시

```bash
# 필수: 복잡한 작업을 입력합니다
/nco-hive "전체 시스템 아키텍처를 재설계하자"

# 9개 AI가 하나의 통합 지능으로 작동합니다
/nco-hive "대규모 리팩토링 계획을 수립하자"
```

> **필수 인자: 작업(문자열)** - 9개 AI가 하나의 통합 지능으로 작동하여 초복잡 작업을 처리합니다.

9개의 AI가 하나의 통합된 지능(Unified AI Hive)으로 작동하는 모드입니다.

## 핵심 개념

```
9개 AI = 1개 NCO AI
모든 AI가 하나의 통합된 지능으로 작동합니다.
```

## 5대 원칙

| 원칙 | 설명 |
|------|------|
| **Context Sharing** | 모든 AI가 동일한 컨텍스트 공유 (Redis + SQLite) |
| **Real-time Sync** | 상태 변화 10ms 이내 전체 동기화 |
| **Conversation Sharing** | 한 AI의 대화를 다른 AI가 참조 가능 |
| **Single Identity** | 외부에서 단일 "NCO AI"로 인식 |
| **Collective Intelligence** | 다중 AI 의견 종합하여 최적 응답 |

## Available Providers (9개)

| Provider | 역할 | Intelligence Score |
|----------|------|-------------------|
| claude-code | 복잡한 작업 (Primary) | 95 |
| opencode | Super provider, 75+ LLMs | 90 |
| gemini | 일반 목적 | 85 |
| gemini-api | API 기반 | 85 |
| codex | 코드 생성 | 83 |
| aider | 코드 편집 | 82 |
| cursor-agent | IDE 통합 | 78 |
| copilot | 자동완성 | 75 |
| ollama | 로컬 모델 | 70 |

## Hive Mode Commands

```bash
# 하이브 모드 작업 (권장)
/nco-hive "complex task"

# 토론 모드 (자동 컨텍스트 공유)
/nco-discussion "topic"

# 합의 모드 (자동 집단 지능)
/nco-consensus "topic"

# 병렬 모드
/nco-parallel "task"
```

## Context Sharing Architecture

```
┌─────────────────────────────────────┐
│         NCO AI Hive                 │
│  ┌─────┐ ┌─────┐ ┌─────┐ ┌─────┐   │
│  │ AI1 │ │ AI2 │ │ AI3 │ │ ... │   │
│  └──┬──┘ └──┬──┘ └──┬──┘ └──┬──┘   │
│     │       │       │       │       │
│     └───────┴───┬───┴───────┘       │
│                 │                    │
│     ┌───────────▼───────────┐       │
│     │   Shared Context      │       │
│     │   (Redis + SQLite)    │       │
│     └───────────────────────┘       │
└─────────────────────────────────────┘
```

## Forbidden Actions (P0 위반)

| 금지 행위 | 설명 |
|----------|------|
| 컨텍스트 무시 | 공유된 컨텍스트를 무시하고 독립 작업 ❌ |
| 동기화 누락 | 상태 변경 후 동기화하지 않음 ❌ |
| 대화 무시 | 다른 AI의 대화/메시지 무시 ❌ |
| 독단적 결정 | 협업 없이 중요 결정 ❌ |

## Usage Examples

### Complex Task
```bash
/nco-hive "implement user authentication with JWT"
```

### Architecture Decision
```bash
/nco-hive "design database schema for multi-tenant SaaS"
```

### Code Review
```bash
/nco-hive "review PR #123 for security vulnerabilities"
```

## Real-time Sync Flow

1. AI가 작업 시작 → Redis에 상태 기록
2. 다른 AI가 10ms 이내 상태 감지
3. 필요시 컨텍스트 요청/공유
4. 결과 통합 → SQLite에 영구 저장

## Related Commands

- `/nco-discussion` - 실시간 토론
- `/nco-consensus` - 합의 도출
- `/nco-parallel` - 병렬 작업
- `/nco-tier1` - 절대 규칙

## Related Files

- `.nco-rules/MANDATORY-UNIFIED-AI-HIVE-RULES.md` - 전체 규칙
