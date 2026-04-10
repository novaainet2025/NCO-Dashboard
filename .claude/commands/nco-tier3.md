# NCO TIER 3: 참조 색인


## 사용 예시

```bash
# 그냥 실행 - TIER 3 참조 색인을 로드합니다
/nco-tier3
```

> **옵션 없음** - 50개 이상의 규칙 파일 중 필요한 항목을 검색할 수 있는 참조 색인을 표시합니다.

TIER 3은 **참조 규칙**입니다. 필요할 때 수동으로 로드합니다.

## 규칙 색인

### 🔴 MANDATORY (필수 규칙)

| 파일 | 용도 | 로드 명령 |
|------|------|----------|
| `MANDATORY-NCO-MASTER-RULES.md` | NCO 마스터 규칙 | `cat .nco-rules/MANDATORY-NCO-MASTER-RULES.md` |
| `MANDATORY-UNIFIED-AI-HIVE-RULES.md` | 통합 AI 하이브 | `/nco-hive` |
| `MANDATORY-ANTI-FALSE-REPORTING-RULES.md` | 거짓 보고 방지 | `/nco-verify` |
| `MANDATORY-AI-COLLABORATION-RULES.md` | AI 협업 규칙 | `/nco-discussion` |
| `MANDATORY-DEBUGGING-RULES.md` | 디버깅 규칙 | 디버깅 작업 시 참조 |
| `MANDATORY-REALTIME-STREAMING-RULES.md` | 실시간 스트리밍 | `/nco-realtime` |
| `MANDATORY-COMMANDER-HIERARCHY-RULES.md` | 커맨더 계층 | `/nco-commander` |
| `MANDATORY-CHIEF-CONDUCTOR-AUTO-DISPATCH.md` | 자동 디스패치 | `/nco-conductor` |

### 🟡 AI Provider 규칙

| 파일 | 용도 |
|------|------|
| `CLAUDE-CODE-NCO-FIRST-RULES.md` | Claude Code 규칙 |
| `CODEX-CLI-NCO-RULES.md` | Codex CLI 규칙 |
| `COPILOT-CLI-NCO-RULES.md` | Copilot CLI 규칙 |
| `OPENCODE-ANTIGRAVITY-AUTH.md` | OpenCode 인증 |
| `cli-ai/` | CLI AI별 규칙 |

### 🟢 Domain 규칙

| 파일 | 용도 |
|------|------|
| `AI-SELECTION-CRITERIA.md` | AI 선택 기준 |
| `MODEL-SELECTION-GUIDELINES.md` | 모델 선택 가이드 |
| `KANBAN-BOARD-RULES.md` | 칸반 보드 규칙 |
| `PLAN-BOARD-RULES.md` | 플랜 보드 규칙 |
| `WEB-DOWNLOADER-*.md` | 웹 다운로더 규칙 |
| `WORKFLOW-RULES.md` | 워크플로우 규칙 |

### 🔵 Reference 문서

| 파일 | 용도 |
|------|------|
| `NCO-AI-ROLES-SPECIFICATION.md` | AI 역할 명세 |
| `NCO-COMMUNICATION-METHODS.md` | 통신 방식 |
| `NCO-AI-ORCHESTRATION-OPTIMIZATION.md` | 오케스트레이션 최적화 |
| `REALTIME-FIRST-RULES.md` | 실시간 우선 규칙 |

## 빠른 로드 명령

```bash
# TIER 1 (절대 규칙)
/nco-tier1

# TIER 2 (세션 규칙)
/nco-tier2

# 특정 규칙 로드
cat .nco-rules/[파일명]

# 전체 규칙 목록
ls -la .nco-rules/
```

## 규칙 검색

```bash
# 키워드로 규칙 검색
grep -r "키워드" .nco-rules/

# 특정 규칙 타입 찾기
ls .nco-rules/MANDATORY-*.md
ls .nco-rules/NCO-*.md
```

## 관련 슬래시 명령

| 명령 | 설명 |
|------|------|
| `/nco-help` | NCO 도움말 |
| `/nco-hive` | 하이브 모드 |
| `/nco-verify` | 검증 모드 |
| `/nco-conductor` | 컨덕터 모드 |
| `/nco-commander` | 커맨더 계층 |

## 관련 파일

- `.nco-rules/TIER3-REFERENCE-INDEX.md` - 전체 색인
