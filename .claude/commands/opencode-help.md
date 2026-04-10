---
description: Claude Code 빠른 참조 가이드 - 도구, 에이전트, 기능 총정리
---

# Claude Code 빠른 참조 가이드

## 사용 예시

```bash
# 그냥 실행 - Claude Code 기능 총정리를 표시합니다
/opencode-help
```

> **옵션 없음** - Claude Code의 도구, 에이전트, 모델, 주요 기능을 한눈에 확인합니다.

---

## 핵심 도구 (Tools)

| 도구 | 용도 |
|------|------|
| `Read` | 파일 읽기 (이미지, PDF, 노트북 지원) |
| `Write` | 파일 생성/덮어쓰기 |
| `Edit` | 파일 부분 수정 (정확한 문자열 교체) |
| `Glob` | 파일 패턴 검색 (`**/*.ts`) |
| `Grep` | 코드 내용 검색 (정규식 지원) |
| `Bash` | 터미널 명령 실행 |
| `Task` | 서브에이전트 실행 (병렬/백그라운드) |
| `WebSearch` | 웹 검색 |
| `WebFetch` | URL 콘텐츠 가져오기 |
| `AskUserQuestion` | 사용자에게 질문 |
| `TaskCreate/Update/List` | 작업 추적 시스템 |

## 서브에이전트 (Task subagent_type)

| 에이전트 | 용도 | 모델 |
|----------|------|------|
| `Explore` | 코드베이스 탐색, 파일 검색 | haiku (빠름) |
| `general-purpose` | 복잡한 멀티스텝 작업 | sonnet |
| `Bash` | 명령 실행 전문 | haiku |
| `Plan` | 구현 계획 설계 | sonnet |

## 모델 선택

| 모델 | 용도 | 비용 |
|------|------|------|
| `opus` | 최고 품질, 복잡한 추론 | 높음 |
| `sonnet` | 균형 (기본값) | 중간 |
| `haiku` | 빠른 작업, 탐색 | 낮음 |

## 병렬 실행

```
# 독립적인 작업을 동시에 실행 (단일 메시지에 여러 Task 호출)
Task(subagent_type="Explore", run_in_background=true)  # 탐색
Task(subagent_type="general-purpose")                    # 구현
Task(subagent_type="Bash")                               # 빌드
```

## 주요 슬래시 명령어

| 명령어 | 설명 |
|--------|------|
| `/ultrawork "작업"` | 최대 성능 모드 (병렬 + 백그라운드) |
| `/nco-discussion "주제"` | 멀티AI 토론 |
| `/nco-parallel "작업"` | 병렬 AI 실행 |
| `/nco-status` | 시스템 상태 확인 |

## 키보드 단축키

| 단축키 | 기능 |
|--------|------|
| `Esc` | 현재 작업 중단 |
| `Ctrl+C` | 취소 |
| `/help` | 도움말 |
| `/clear` | 대화 초기화 |

## 관련 명령어

- `/opencode-agents` - 서브에이전트 상세 정보
- `/opencode-models` - 모델 상세 정보
- `/opencode-run` - 작업 실행 가이드
- `/ultrawork` - 최대 성능 모드
