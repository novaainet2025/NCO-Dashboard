# MANDATORY SESSION INITIALIZATION RULES

**Priority:** P0 - ABSOLUTE
**Applies to:** ALL AI Agents (claude-code, gemini, codex, ollama, copilot, cursor-agent, aider)
**Enforcement:** Session start failure if not followed

---

## 🚨 세션 시작 시 필수 절차 (MANDATORY ON EVERY SESSION START)

### Step 1: 마스터 규칙 문서 읽기 (FIRST ACTION)

**모든 AI는 세션 시작 시 반드시 이 문서를 가장 먼저 읽어야 합니다:**

```
.nco-rules/NCO-SUPREME-ORCHESTRATOR-MASTER.md
```

### Step 2: 시스템 상태 확인

```bash
/nco-status
```

### Step 3: 이전 세션 컨텍스트 확인

```bash
# 이전 작업 컨텍스트 확인
cat .nco_context/current_task.json 2>/dev/null || echo "No previous context"
cat .nco_context/ai_assignments.json 2>/dev/null || echo "No assignments"
```

---

## 필수 읽기 순서 (MANDATORY READING ORDER)

| 순서 | 문서 | 목적 |
|------|------|------|
| 1 | `.nco-rules/NCO-SUPREME-ORCHESTRATOR-MASTER.md` | 최상위 규칙 (6-Step Protocol, 12 Principles) |
| 2 | `CLAUDE.md` (프로젝트 루트) | 프로젝트별 가이드 |
| 3 | `.nco-rules/CLAUDE.md` | NCO 워크플로우 규칙 |

---

## AI별 추가 필수 문서

| AI | 추가 필수 문서 |
|----|---------------|
| claude-code | `.nco-rules/cli-ai/CLAUDE-CODE-RULES.md` |
| gemini | `.nco-rules/cli-ai/GEMINI-RULES.md` |
| codex | `.nco-rules/cli-ai/CODEX-RULES.md` |
| ollama | `.nco-rules/cli-ai/OLLAMA-RULES.md` |
| copilot | `.nco-rules/cli-ai/COPILOT-RULES.md` |
| cursor-agent | `.nco-rules/cli-ai/CURSOR-AGENT-RULES.md` |

---

## 세션 초기화 체크리스트

```markdown
□ NCO-SUPREME-ORCHESTRATOR-MASTER.md 읽음
□ 현재 AI에 해당하는 규칙 파일 읽음
□ /nco-status로 시스템 상태 확인
□ 이전 컨텍스트 확인
□ 작업 시작 준비 완료
```

---

## 위반 시 처리

| 위반 유형 | 심각도 | 조치 |
|-----------|--------|------|
| 마스터 규칙 미읽음 | P0 | 세션 무효화, 재시작 필요 |
| 시스템 상태 미확인 | P1 | 경고, 즉시 확인 요청 |
| 컨텍스트 미확인 | P2 | 알림, 확인 권장 |

---

## API 기반 자동 로드 (선택사항)

NCO API를 통한 자동 규칙 로드:

```bash
# 세션 시작 시 규칙 로드 API
curl http://localhost:6200/api/rules/session-init

# 응답 예시
{
  "master_rules": ".nco-rules/NCO-SUPREME-ORCHESTRATOR-MASTER.md",
  "ai_specific_rules": ".nco-rules/cli-ai/{provider}-RULES.md",
  "status": "ready"
}
```

---

## 자동 적용 설정

### Claude Code 설정 (.claude/settings.json)

```json
{
  "sessionInit": {
    "autoReadFiles": [
      ".nco-rules/NCO-SUPREME-ORCHESTRATOR-MASTER.md",
      "CLAUDE.md"
    ]
  }
}
```

### NCO 백엔드 설정

```yaml
# /opt/neural-cli-orchestrator/config/session-init.yaml
session_init:
  mandatory_reads:
    - path: ".nco-rules/NCO-SUPREME-ORCHESTRATOR-MASTER.md"
      priority: 1
      required: true
    - path: "CLAUDE.md"
      priority: 2
      required: true

  verify_on_start: true
  fail_on_missing: true
```

---

**Last Updated:** 2025-12-27
**Version:** 1.0.0
**Status:** ENFORCED
