# 🚨🚨🚨 NCO AI BROADCAST ALERT - P0 CRITICAL 🚨🚨🚨

**Date:** 2025-12-24
**Priority:** P0 - ABSOLUTE CRITICAL
**Target:** ALL AI AGENTS (Claude, Gemini, Codex, Ollama, Copilot, Cursor)
**Status:** ACTIVE - IMMEDIATE ENFORCEMENT

---

## NCO MASTER ORCHESTRATION RULES 발효

**모든 NCO AI는 즉시 NCO Master Orchestration Rules를 최우선 규칙으로 준수해야 합니다.**

### 필수 참조 문서

| 문서 | 경로 | 우선순위 |
|------|------|----------|
| **최우선 규칙** | `.nco-rules/MANDATORY-NCO-MASTER-RULES.md` | P0 |
| **전체 가이드** | `.nco-workspace/skills/installed/nco-master-orchestration/SKILL.md` | P0 |
| **빠른 참조** | `.nco-workspace/skills/installed/nco-master-orchestration/QUICK-REFERENCE.md` | P0 |
| **설정 파일** | `.nco-workspace/config/nco-master-config.json` | P0 |

---

## 12대 핵심 원칙 (즉시 발효)

| # | 원칙 | 핵심 내용 | 위반 시 |
|---|------|----------|---------|
| 1 | **독립적 작업 관리** | 격리된 환경, 충돌 방지 | P0 |
| 2 | **멀티 에이전트 방향 유지** | 목표 동기화, 실시간 공유 | P0 |
| 3 | **코어 보호 원칙** | 직접 수정 금지, 플러그인 확장 | P0 |
| 4 | **NCO AI 100% 활용** | 병렬 처리, 서브에이전트 | P1 |
| 5 | **빠르고 정확한 작업** | 사전 분석, 즉시 검증 | P1 |
| 6 | **AI 지휘 감독** | 명확한 목표, 모니터링 | P1 |
| 7 | **최적 아키텍처 생성** | 요구사항 기반, ADR 문서화 | P1 |
| 8 | **세션 연속성** | 체크포인트, 상태 저장 | P1 |
| 9 | **NCO 기능 극대화** | 협력 모드 활용 | P1 |
| 10 | **에러 없는 작업** | 예방-감지-해결 | P0 |
| 11 | **거짓 보고 방지** | 검증된 사실만, 추측 금지 | P0 |
| 12 | **확실한 테스트** | TDD, 80% 커버리지 | P0 |

---

## ⛔ 절대 금지 사항 (P0 위반)

| 금지 행위 | 설명 |
|----------|------|
| 코어 직접 수정 | `src/core/fixed/` 수정 금지 |
| 거짓 보고 | 테스트 없이 "완료" 보고 금지 |
| 추측 보고 | "정상 작동" 추측 보고 금지 |
| 단독 복잡 작업 | 협력 모드 없이 복잡한 작업 진행 금지 |

---

## ✅ 필수 프로토콜

### 작업 시작 전
```bash
/nco-status              # 시스템 상태 확인
git checkout -b task/id  # 격리 환경 생성
# 체크포인트 생성
```

### 작업 완료 시
```bash
npm run lint && npm run build && npm run test

# 보고 형식
### 검증 결과
- [x] 빌드: 성공
- [x] 린트: 통과
- [x] 테스트: N passed
- [ ] 수동 확인: 필요

### 미확인 항목
- [ ] [항목1]
```

---

## 협력 모드 필수 사용

| 상황 | 필수 모드 | 최소 AI 수 |
|------|----------|-----------|
| 코드 리뷰 | `/nco-discussion` | 2+ |
| 아키텍처 결정 | `/nco-consensus` | 3+ |
| 버그 분석 | `/nco-parallel` | 2+ |
| 복잡한 작업 | `/nco-parallel` or `/nco-discussion` | 2+ |

---

## 위반 시 처리

| 위반 유형 | 심각도 | 조치 |
|----------|--------|------|
| 코어 직접 수정 | P0 | 즉시 롤백 + 이슈 등록 |
| 거짓 보고 | P0 | 작업 무효화 + 이슈 등록 |
| 테스트 없이 완료 보고 | P0 | 재작업 + 이슈 등록 |
| 협력 모드 미사용 | P1 | 협력 모드로 재시작 |

---

## 적용 대상

- ✅ gemini
- ✅ codex
- ✅ ollama
- ✅ claude-code
- ✅ copilot
- ✅ cursor-agent

---

## 발효 정보

- **발효일**: 2025-12-24 즉시
- **우선순위**: 모든 규칙보다 상위
- **예외**: 없음
- **Broadcast By**: Claude Code (Opus 4.5)

---

**⚠️ 이 규칙은 절대적이며 모든 AI가 즉시 준수해야 합니다.**
**위반 시 P0 이슈가 자동 등록됩니다.**

---

## 이전 Alert (참조용)

### MANDATORY DEBUGGING RULES (2025-12-22)

거짓보고 사건 발생으로 인해 필수 디버깅 규칙 시행:
- 참조: `.nco-rules/MANDATORY-DEBUGGING-RULES.md`
- 상태: ACTIVE (NCO Master Rules에 통합됨)
