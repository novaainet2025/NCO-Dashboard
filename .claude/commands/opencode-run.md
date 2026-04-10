---
description: Claude Code 작업 실행 가이드 - 직접, 병렬, 백그라운드 실행 방법
---

# Claude Code 작업 실행 가이드

## 사용 예시

```bash
# 필수: 실행할 작업을 입력합니다
/opencode-run "이 코드를 분석해줘"

# 병렬 실행 지시
/opencode-run "3개 파일을 동시에 수정해줘" --parallel

# 최대 성능 모드
/ultrawork "전체 프로젝트 리팩토링"
```

> **필수 인자: 작업(문자열)** - Claude Code의 다양한 실행 방식을 활용하여 작업을 수행합니다.

---

## 실행 방식

### 1. 직접 실행 (기본)

Claude Code가 도구를 직접 사용하여 작업 수행:

```
사용자: "src/App.tsx의 타입 에러를 수정해줘"
→ Read로 파일 읽기 → Edit로 수정 → Bash(tsc)로 검증
```

### 2. 서브에이전트 실행

Task 도구로 전문 에이전트에게 위임:

```
# 탐색 위임
Task(subagent_type="Explore", prompt="WebSocket 관련 파일 모두 찾기")

# 복잡한 작업 위임
Task(subagent_type="general-purpose", prompt="인증 모듈 리팩토링")
```

### 3. 병렬 실행

독립적인 작업을 동시에 처리 (단일 메시지에 여러 Task):

```
# 3개 작업 동시 실행
Task(subagent_type="Explore", prompt="컴포넌트 구조 분석")
Task(subagent_type="Explore", prompt="API 엔드포인트 분석")
Task(subagent_type="Bash", prompt="현재 빌드 상태 확인")
```

### 4. 백그라운드 실행

오래 걸리는 작업을 백그라운드에서 실행:

```
Task(subagent_type="general-purpose", run_in_background=true, prompt="전체 테스트 분석")
# → output_file 경로 반환, 나중에 Read로 결과 확인
```

### 5. 최대 성능 모드 (Ultrawork)

```
/ultrawork "복잡한 작업"
→ Phase 1: 작업 분해 + TaskCreate
→ Phase 2: 병렬 탐색 (background)
→ Phase 3: 병렬 구현
→ Phase 4: 검증 + 보고
```

---

## NCO 연동 실행

Claude Code에서 다른 AI 프로바이더에게 작업 위임:

```bash
# 단일 AI에 위임
/nco-task gemini "UI 컴포넌트 디자인"
/nco-task codex "알고리즘 구현"
/nco-task aider "대규모 리팩토링"

# 멀티AI 토론
/nco-discussion "이 아키텍처의 장단점을 논의해"

# 병렬 AI 실행
/nco-parallel "이 버그의 원인을 분석해"

# 하이브 모드 (9개 AI 통합)
/nco-hive "전체 시스템 최적화"
```

---

## 실행 방식 선택 가이드

| 작업 복잡도 | 권장 방식 |
|------------|----------|
| 파일 1개 수정 | 직접 실행 |
| 파일 2~3개 수정 | 직접 실행 또는 서브에이전트 |
| 파일 4개 이상 | 병렬 서브에이전트 |
| 코드베이스 전반 탐색 | Explore 에이전트 |
| 대규모 리팩토링 | `/ultrawork` 또는 NCO 협업 |
| 아키텍처 결정 | `/nco-discussion` |

## 관련 명령어

- `/ultrawork` - 최대 성능 모드
- `/opencode-help` - Claude Code 빠른 참조
- `/opencode-agents` - 서브에이전트 상세 정보
- `/opencode-models` - 모델 선택 가이드
- `/nco-task` - NCO AI 위임
