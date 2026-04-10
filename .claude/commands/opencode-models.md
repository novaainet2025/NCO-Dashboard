---
description: Claude Code 모델 참조 - Opus, Sonnet, Haiku 선택 가이드
---

# Claude Code 모델 참조

## 사용 예시

```bash
# 그냥 실행 - 사용 가능한 모델 목록과 선택 가이드를 표시합니다
/opencode-models
```

> **옵션 없음** - Claude Code에서 사용 가능한 모델과 용도별 선택 가이드를 표시합니다.

---

## 사용 가능 모델

### Claude 모델 (기본)

| Model ID | 이름 | 컨텍스트 | 특징 |
|----------|------|----------|------|
| `opus` | Claude Opus 4.5 | 200K | 최고 품질, 복잡한 추론, 창의적 작업 |
| `sonnet` | Claude Sonnet 4 | 200K | 균형 (기본값), 대부분의 작업에 적합 |
| `haiku` | Claude Haiku 3.5 | 200K | 빠르고 저렴, 간단한 작업/탐색 |

### 모델 선택 기준

| 작업 유형 | 권장 모델 | 이유 |
|-----------|-----------|------|
| 복잡한 아키텍처 설계 | `opus` | 깊은 추론 능력 |
| 일반 코딩 작업 | `sonnet` | 균형 잡힌 성능 (기본값) |
| 파일 탐색/검색 | `haiku` | 빠른 응답, 비용 절약 |
| 버그 수정 | `sonnet` | 충분한 추론 + 적절한 속도 |
| 대규모 리팩토링 | `opus` | 전체 구조 파악 능력 |
| 간단한 수정 | `haiku` | 빠르고 정확 |
| 코드 리뷰 | `sonnet` 또는 `opus` | 품질 보장 |

---

## 서브에이전트에서 모델 지정

Task 도구의 `model` 파라미터로 에이전트별 모델 선택 가능:

```
# 빠른 탐색 (haiku)
Task(subagent_type="Explore", model="haiku", prompt="파일 찾기")

# 복잡한 작업 (opus)
Task(subagent_type="general-purpose", model="opus", prompt="아키텍처 분석")

# 기본값 사용 (sonnet - 지정 안 하면 부모 모델 상속)
Task(subagent_type="general-purpose", prompt="코드 수정")
```

---

## 비용 최적화 전략

| 전략 | 설명 |
|------|------|
| **탐색은 haiku** | Explore 에이전트는 항상 `model="haiku"` 지정 |
| **구현은 sonnet** | 코드 작성/수정은 기본 sonnet |
| **설계는 opus** | 아키텍처 결정, 복잡한 분석만 opus |
| **병렬은 haiku** | 백그라운드 병렬 작업은 haiku로 비용 절감 |

---

## NCO AI 프로바이더와의 관계

Claude Code는 NCO 시스템의 **Commander** 역할로, 다른 AI 프로바이더와 협업합니다:

| 프로바이더 | 역할 | Claude Code에서 호출 |
|-----------|------|---------------------|
| claude-code | Commander (자기 자신) | 직접 실행 |
| gemini | Designer | `/nco-task gemini "UI 디자인"` |
| codex | Engineer | `/nco-task codex "코드 생성"` |
| aider | Engineer | `/nco-task aider "리팩토링"` |
| copilot | Researcher | `/nco-task copilot "패턴 검색"` |
| ollama | Validator | `/nco-task ollama "로컬 검증"` |

## 관련 명령어

- `/opencode-help` - Claude Code 빠른 참조
- `/opencode-agents` - 서브에이전트 상세 정보
- `/opencode-run` - 작업 실행 가이드
- `/nco-providers` - NCO AI 프로바이더 목록
