# PDCA Completion Report: cli-command-claude-code-migration

> Generated: 2026-02-01
> Match Rate: 100%
> Status: COMPLETED

---

## 1. Summary

OpenCode CLI 전용이었던 5개 커스텀 슬래시 명령어(`/ultrawork`, `/opencode-help`, `/opencode-agents`, `/opencode-models`, `/opencode-run`)를 Claude Code 전용 실행 프롬프트/참조 문서로 전환한 작업.

## 2. Scope

| 항목 | 내용 |
|------|------|
| 대상 파일 | 5개 (`.claude/commands/` 내) |
| 변경 유형 | 전면 재작성 (OpenCode -> Claude Code) |
| 영향 범위 | 슬래시 명령어 시스템 (코드 변경 없음) |

## 3. Changes

### 3.1 ultrawork.md
| 항목 | Before | After |
|------|--------|-------|
| 역할 | OpenCode `ulw` 키워드 문서 | Claude Code 4-Phase 자동 실행 프롬프트 |
| 의존성 | OpenCode CLI + oh-my-opencode 필수 | Claude Code 단독 실행 (Task, Explore, Bash) |
| 실행 방식 | 참조 문서 | **실행 지시** (Phase 1~4 자동 수행) |

**Phase 구조:**
1. 작업 분해 + TaskCreate
2. 병렬 Explore 에이전트 (background)
3. 병렬 구현 (general-purpose 에이전트)
4. tsc + eslint 검증 + 결과 보고

### 3.2 opencode-help.md
| 항목 | Before | After |
|------|--------|-------|
| 내용 | OpenCode CLI 명령어 참조 | Claude Code 도구/에이전트/모델 총정리 |
| 포함 | opencode run, auth, models, agent, github | Read, Write, Edit, Glob, Grep, Bash, Task, WebSearch 등 |

### 3.3 opencode-agents.md
| 항목 | Before | After |
|------|--------|-------|
| 내용 | Sisyphus 에이전트 (5종) | Claude Code Task 서브에이전트 (4종) |
| 에이전트 | Sisyphus, Oracle, Frontend Engineer, Librarian, Explore | Explore, general-purpose, Bash, Plan |
| 추가 | - | bkit 에이전트 7종 참조, 에이전트 vs 직접 실행 선택 가이드 |

### 3.4 opencode-models.md
| 항목 | Before | After |
|------|--------|-------|
| 내용 | 36개 Antigravity/Gemini 모델 목록 | Opus/Sonnet/Haiku 3종 선택 가이드 |
| 포함 | 인증 설정, Config 예시, 무료 할당량 설명 | 용도별 모델 선택, 비용 최적화 전략, NCO 프로바이더 연계 |

### 3.5 opencode-run.md
| 항목 | Before | After |
|------|--------|-------|
| 내용 | `opencode run` CLI 옵션 가이드 | Claude Code 5가지 실행 방식 가이드 |
| 실행 방식 | opencode run "msg" | 직접, 서브에이전트, 병렬, 백그라운드, Ultrawork |

## 4. Verification Results

| 검증 항목 | 결과 | 상세 |
|-----------|------|------|
| 스킬 로드 | ✅ 5/5 | 모든 description이 한글로 정상 표시 |
| YAML front matter | ✅ 5/5 | `---` 열기/닫기 정상, description 추출 성공 |
| 마크다운 구조 | ✅ 5/5 | 코드블록 균형, 사용 예시 섹션 존재 |
| OpenCode 잔여 참조 | ✅ 0건 | Sisyphus, Antigravity, oh-my-opencode 등 전무 |

## 5. Metrics

| 지표 | 값 |
|------|-----|
| Match Rate | 100% |
| 파일 수 | 5 |
| 테스트 항목 | 4 |
| 통과 | 4/4 |
| 잔여 이슈 | 0 |

## 6. Git

| 항목 | 값 |
|------|-----|
| 이전 커밋 | `cb310ed0` (Korean translation + role swap) |
| 이번 변경 | 미커밋 (5개 파일 수정) |
| 커밋 대기 파일 | ultrawork.md, opencode-help.md, opencode-agents.md, opencode-models.md, opencode-run.md |

## 7. Lessons Learned

1. **bash heredoc에서 backtick 주의**: Python 코드 내 backtick이 bash 명령어로 해석되어 파일 손상 발생. `Write` 도구 직접 사용으로 해결.
2. **문서 =/= 실행 프롬프트**: 단순 참조 문서는 Claude Code에서 정보 표시만 하지만, 실행 지시(Phase 1~4)를 포함하면 자동 수행 프롬프트로 전환 가능.
3. **명령어 이름 유지**: `opencode-*` 파일명은 유지하되 내용만 Claude Code로 전환. 기존 사용 습관 보존.

## 8. Next Steps

- [ ] 5개 파일 커밋
- [ ] `/ultrawork` 실제 작업 테스트 (복잡한 작업 위임 시 4-Phase 자동 실행 확인)
- [ ] 필요시 `opencode-*` 파일명을 `claude-*`로 rename 검토
