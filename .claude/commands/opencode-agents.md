---
description: Claude Code 서브에이전트 시스템 - 병렬 작업, 백그라운드 탐색
---

# Claude Code 서브에이전트 시스템

## 사용 예시

```bash
# 그냥 실행 - 사용 가능한 에이전트 목록을 표시합니다
/opencode-agents
```

> **옵션 없음** - Claude Code의 서브에이전트 유형, 용도, 실행 방법을 표시합니다.

---

## 서브에이전트 유형

Claude Code는 `Task` 도구를 통해 전문화된 서브에이전트를 실행합니다.

### 탐색 에이전트

| 에이전트 | subagent_type | 용도 |
|----------|---------------|------|
| **Explore** | `Explore` | 코드베이스 빠른 탐색, 파일/키워드 검색 |

- 사용 가능 도구: Glob, Grep, Read, WebSearch, WebFetch
- 권장 모델: `haiku` (빠르고 저렴)
- 3단계 탐색 깊이: `quick`, `medium`, `very thorough`

### 범용 에이전트

| 에이전트 | subagent_type | 용도 |
|----------|---------------|------|
| **General Purpose** | `general-purpose` | 복잡한 멀티스텝 작업, 코드 검색+실행 |

- 사용 가능 도구: 전체 (Read, Write, Edit, Bash, Glob, Grep 등)
- 권장 모델: `sonnet` (균형)

### 실행 에이전트

| 에이전트 | subagent_type | 용도 |
|----------|---------------|------|
| **Bash** | `Bash` | 명령 실행, git 작업, 빌드 |

- 사용 가능 도구: Bash만
- 권장 모델: `haiku` (빠름)

### 설계 에이전트

| 에이전트 | subagent_type | 용도 |
|----------|---------------|------|
| **Plan** | `Plan` | 구현 계획 설계, 아키텍처 분석 |

- 사용 가능 도구: 읽기 전용 (Read, Glob, Grep 등)
- 권장 모델: `sonnet`

---

## 실행 방법

### 기본 실행
```
Task(subagent_type="Explore", prompt="src/components에서 WebSocket 관련 파일 찾기")
```

### 백그라운드 실행
```
Task(subagent_type="Explore", run_in_background=true, prompt="전체 코드베이스 구조 분석")
```

### 병렬 실행 (단일 메시지에 여러 Task)
```
# 동시에 3개 에이전트 실행
Task(subagent_type="Explore", prompt="타입 정의 파일 탐색")
Task(subagent_type="Explore", prompt="테스트 파일 탐색")
Task(subagent_type="Bash", prompt="tsc --noEmit 실행")
```

### 모델 지정
```
Task(subagent_type="general-purpose", model="haiku", prompt="간단한 작업")
Task(subagent_type="general-purpose", model="opus", prompt="복잡한 추론 작업")
```

---

## bkit 에이전트 (플러그인)

bkit 플러그인에서 제공하는 전문 에이전트:

| 에이전트 | 용도 |
|----------|------|
| `bkit:gap-detector` | 설계-구현 갭 분석 |
| `bkit:pdca-iterator` | 자동 반복 개선 |
| `bkit:code-analyzer` | 코드 품질 분석 |
| `bkit:report-generator` | 완료 보고서 생성 |
| `bkit:starter-guide` | 초보자 가이드 |
| `bkit:design-validator` | 설계 문서 검증 |
| `bkit:qa-monitor` | Docker 로그 기반 QA |

---

## 에이전트 vs 직접 실행 선택 기준

| 상황 | 방법 |
|------|------|
| 특정 파일 1~2개 읽기 | `Read` 직접 사용 |
| 특정 클래스/함수 검색 | `Glob`/`Grep` 직접 사용 |
| 코드베이스 전반 탐색 | `Task(Explore)` 사용 |
| 여러 파일 동시 수정 | `Task(general-purpose)` 병렬 사용 |
| 빌드/테스트 실행 | `Bash` 직접 또는 `Task(Bash)` |

## 관련 명령어

- `/opencode-help` - Claude Code 빠른 참조
- `/opencode-models` - 모델 상세 정보
- `/opencode-run` - 작업 실행 가이드
- `/ultrawork` - 최대 성능 모드 (에이전트 자동 활용)
