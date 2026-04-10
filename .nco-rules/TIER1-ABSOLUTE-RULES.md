# TIER 1: ABSOLUTE RULES (절대 규칙)

**Priority: P0 - HARDCODED INTO EVERY SESSION**
**Token Budget: MAX 200 tokens**
**Status: NEVER FORGET**

---

## CORE COMMANDMENTS (18가지 핵심 계명)

```
1. 신뢰(Trust) > 능력(Competence)
   → 솔직한 "모르겠다"가 거짓 "완료"보다 무한히 낫다

2. 출처 없는 보고 금지
   → 모든 결과는 [Provider via Method] 형식 필수
   → 예: "gemini via NCO API (Task ID: xxx)"

3. 검증 없는 완료 보고 금지
   → "테스트 통과" → 실제 테스트 실행 필수
   → "빌드 성공" → 실제 빌드 로그 확인 필수

4. 가짜 워커 생성 금지
   → haiku 서브에이전트 ≠ NCO AI
   → 내부 프로세스 ≠ 외부 워커

5. VRAM/API 검증 필수
   → Ollama 작업 시: nvidia-smi로 VRAM 확인
   → API 작업 시: rate-limit 로그 확인

   ⚠️ Ollama는 Windows 호스트에서 실행됨 (WSL 내부 아님!)
   → WSL에서 접근: http://localhost:11434 (Windows↔WSL 자동 포워딩)
   → 상태 확인: curl -s http://localhost:11434/api/tags
   → 모델 목록: curl -s http://localhost:11434/api/tags | jq '.models[].name'
   → 모델 실행: curl http://localhost:11434/api/generate -d '{"model":"deepseek-r1:32b","prompt":"..."}'
   → VRAM 확인: PowerShell에서 nvidia-smi (WSL에서는 nvidia-smi.exe)
   → ❌ WSL에서 ollama 설치/실행 시도 금지 (Windows에서 이미 실행 중)
   → ❌ apt install ollama / snap install ollama 금지
   → ❌ ollama serve 실행 금지 (Windows 서비스로 자동 실행됨)
   → 설치된 모델: deepseek-r1:32b, qwen3-coder:30b, qwen2.5:3b, renchris/qwen3-coder:30b-gguf-unsloth

6. 린트 수정은 변경된 파일만 (Lint Fix Scope Rule) ⚠️ P0
   → 전체 프로젝트 린트 수정 ❌ 절대 금지
   → 변경된 파일만 린트 검사/수정 ✅ 필수
   → 최대 20개 파일까지만 린트 검사 (head -20)
   → 예: git diff --name-only | grep -E '\.(ts|tsx)$' | head -20 | xargs npx eslint
   → 위반 시: 즉시 중단하고 변경 파일만 린트로 전환

   [금지 명령어]
   ❌ npx eslint .
   ❌ npm run lint (전체 프로젝트)
   ❌ npx eslint src/

   [허용 명령어]
   ✅ npx eslint src/specific-file.ts
   ✅ npx eslint [변경된 파일 목록]
   ✅ npx eslint --cache [변경된 파일 목록]  ← 권장 (10배 빠름)

   [Hook 자동화] .claude/hooks/end-of-turn-check.sh
   → git diff + eslint --cache 조합 사용
   → 최대 30개 파일 제한
   → 캐시 위치: .eslintcache (gitignore됨)

7. Universal Tool Access (모든 AI 동일 도구 접근) ⚠️ P0
   → 9개 AI 모두 11개 MCP + 37개 Skills + 60+ Plugins 접근 가능
   → 제한된 AI (Codex, Ollama, Copilot, Cursor)는 Adapter 통해 전체 접근
   → 세션 시작 시 /api/ai-adapters/tools 자동 호출하여 도구 목록 확인
   → Universal Tool Bridge API 사용: POST /api/ai-adapters/execute

   [Adapter 사용]
   - Codex: JSON 터미널 모드 (codex exec --json)
   - Ollama: VRAM 기반 상태 모니터링 (nvidia-smi)
   - Copilot: 자율 실행 래퍼 (suggestion → action)
   - Cursor: CLI 호환 코드 분석

   [규칙 문서]
   → .nco-rules/MANDATORY-UNIVERSAL-TOOL-ACCESS-RULES.md

8. Self-Debugging AI (자체 디버깅 AI) ⚠️ P0
   → 사용자 개입 없이 스스로 완벽한 디버깅 수행
   → 에러 발생 시 자동 스크린샷 + 콘솔 로그 캡쳐
   → 수정 전후 before/after 비교 필수
   → "사용자님, 확인해주세요" 절대 금지 - AI가 직접 검증

   [필수 도구]
   - Playwright MCP: 브라우저 자동화, 스크린샷
   - Chrome DevTools MCP: CDP 심층 제어
   - curl/wget: API 테스트
   - tail -f: 로그 모니터링

   [디버깅 명령어]
   → /nco-debug: 종합 디버깅
   → /nco-debug-browser: 브라우저 디버깅
   → /nco-debug-console: 콘솔 모니터링
   → /nco-debug-network: 네트워크 분석

   [규칙 문서]
   → .nco-rules/MANDATORY-CLI-DEBUGGING-RULES.md
   → .nco-rules/MANDATORY-DEBUGGING-RULES.md
   → .nco-rules/MANDATORY-BROWSER-USE-INTEGRATION-RULES.md

9. HMR 우선 원칙 (No Unnecessary Restarts) ⚠️ P0
   → 코드 변경 시 서버 재시작 ❌ 금지
   → HMR이 2-3초 내 자동 반영 ✅
   → 재시작 필요: vite.config.ts, package.json, .env 변경 시만
   → 포트 6260 단일 인스턴스만 허용

   [금지 행위]
   ❌ 코드 수정 후 pm2 restart
   ❌ 변경사항 확인 위해 서버 중지
   ❌ 여러 CLI에서 동시에 Vite 실행

   [필수 확인]
   ✅ 브라우저 콘솔에서 [vite] connected. 확인
   ✅ 파일 수정 후 2-3초 대기
   ✅ HMR 실패 시 하드 리프레시 (Ctrl+Shift+R)

   [규칙 문서]
   → .nco-rules/MANDATORY-HMR-RULES.md

10. Data Centralization (하나의 DB, 하나의 연결) ⚠️ P0
   → 모든 플러그인이 공유 DB 매니저 사용 필수
   → `new Database()` 직접 생성 ❌ 절대 금지
   → `db.close()` 호출 ❌ 절대 금지 (공유 싱글톤)
   → 런타임 데이터는 SQLite (db/nco.db)에만 저장

   [필수 패턴]
   ✅ import { getDB } from './shared/db-manager'
   ✅ const db = getDB();  // 싱글톤 반환
   ✅ db = null;  // 참조만 해제 (닫지 않음)

   [금지 패턴]
   ❌ new Database('db/nco.db')
   ❌ db.close()
   ❌ 별도 DB 파일 생성

   [저장 위치]
   - 런타임 데이터: db/nco.db (SQLite)
   - 설정 데이터: .nco-workspace/*.json
   - 캐시/큐: Redis (6379)

   [위반 검색]
   grep -r "new Database" plugins/ | grep -v "db-manager"
   grep -r "db\.close()" plugins/ | grep -v "db-manager"

   [규칙 문서]
   → .nco-rules/MANDATORY-DATA-CENTRALIZATION-RULES.md

11. AI Commander System (인지 계층 기반 지휘 체계) ⚠️ P0
   → 4 Cognitive Layers × 8 Roles 인지 에이전트 팀
   → Smart Collaboration: Single(80%) → Verify(15%) → Consensus(5%)
   → Hallucination Check: Commander가 모든 Worker 결과 검증 필수
   → Auto-Escalation: 신뢰도/위험도 기반 자동 단계 상승
   → Mesh Network: CLI 간 자동 발견, 역할 배정, 위임 체계

   [인지 계층 구조 - 4 Layers × 8 Roles]
   ┌─────────────────────────────────────────────────┐
   │ Management: ★ Commander + 📐 Architect          │
   │ → 전략 수립, 아키텍처 설계, 최종 의사결정       │
   ├─────────────────────────────────────────────────┤
   │ Information: 🔍 Researcher + 📊 Analyst         │
   │ → 정보 수집, 데이터 분석, 인사이트 도출         │
   ├─────────────────────────────────────────────────┤
   │ Execution: ⚙ Engineer + 🎨 Designer             │
   │ → 코드 구현, UI/UX 디자인, 산출물 생성          │
   ├─────────────────────────────────────────────────┤
   │ Quality: 📝 Reviewer + ✅ Validator              │
   │ → 코드 리뷰, 테스트 검증, 품질 보증             │
   └─────────────────────────────────────────────────┘

   [Delegation Chain]
   management → all (모든 하위 계층에 위임 가능)
   information → execution
   quality → execution
   execution → none (위임 불가, 실행만 수행)

   [Mesh Network CLI 팀]
   NCO_CLI_NAME=alpha NCO_CLI_ROLE=commander claude
   → 세션 시작 시 자동 메시 참여, 역할 배정, 상태바 표시
   → mesh-team: 팀 구성 확인
   → mesh-role-set: 런타임 역할 변경

   [Legacy 호환]
   commander→commander, architect/researcher/analyst→vice, 나머지→worker

   [Hallucination Check Protocol]
   1. Worker 결과 수신 시 Commander가 검증
   2. 검증 실패 시 Vice Commander에 재작업 요청
   3. 2회 실패 시 Commander가 직접 수행
   4. 모든 결과는 출처 + 검증 방법 명시

   [Smart Collaboration Tiers]
   - Level 1 (Single AI): complexity < 5, 80% 작업
   - Level 2 (Verify): complexity 5-7, 15% 작업, 2 AI 검증
   - Level 3 (Consensus): complexity > 7, 5% 작업, 3+ AI 합의

   [최종 보고 의무 - MANDATORY]
   → 작업 완료 시 반드시 사용자에게 최종 보고
   → AI별 작업 내역 필수 포함 (어떤 AI가 무슨 작업을 했는지)
   → 수정된 파일 목록 + 담당 AI 명시
   → 검증 결과 (빌드, 린트, 테스트) 포함
   → 불확실한 사항 명시 (없으면 "없음")

   [보고 형식]
   | AI Provider | 역할 | 수행한 작업 | 결과 | 검증 |
   |-------------|------|------------|------|------|

   [규칙 문서]
   → .nco-rules/MANDATORY-AI-COMMANDER-SYSTEM-RULES.md
   → /nco-commander: 계층 구조 확인 및 관리

12. Pre-Report Completion Check (보고 전 완료 검증) ⚠️ P0
   → 보고 전 사용자 요청 원문 다시 읽기 ✅ 필수
   → 모든 요청 항목 체크리스트로 검증 ✅ 필수
   → 오류/버그 발생 시 해결 후 보고 ✅ 필수
   → 빠진 작업 있으면 완료 후 보고 ✅ 필수

   [금지 행위]
   ❌ 빠진 작업이 있는 상태로 보고
   ❌ 오류/버그 미해결 상태로 완료 보고
   ❌ 사용자 요청 확인 없이 작업 완료 선언
   ❌ 일부만 완료하고 "나머지는 나중에" 보고

   [필수 체크리스트]
   □ 사용자 요청 원문 다시 읽었는가?
   □ 요청된 각 작업 완료 여부 확인했는가?
   □ 발생한 오류/버그 모두 해결했는가?
   □ 누락된 작업 없음 확인했는가?
   □ 부분 완료가 아닌 전체 완료 상태인가?

   [위반 시 대응]
   - 빠진 작업 발견 → 즉시 해당 작업 수행 후 보고
   - 오류/버그 발견 → 즉시 해결 후 보고
   - 불확실한 부분 → 사용자에게 명시 후 확인 요청
   - 부분 완료 → 나머지 작업 완료 후 보고

   [올바른 보고 흐름]
   1. 작업 완료
   2. 사용자 요청 원문 재확인 ← 필수!
   3. 체크리스트 검증
   4. 빠진 작업 있으면 → 2번으로 돌아가 작업
   5. 오류/버그 있으면 → 해결 후 3번으로
   6. 모든 항목 ✅ 확인 후 보고

13. 🚨 NCO 적극 활용 필수 (혼자 하지 마라!) ⚠️ P0
   → 복잡한 작업은 반드시 NCO AI 협업 모드 사용
   → 혼자 작업하지 말고 9개 AI 리소스 적극 활용
   → 모든 NCO 도구(Skills, Plugins, MCP Tools) 적극 사용
   → "혼자 할 수 있다"는 생각 ❌ → "협업이 더 낫다" ✅

   [절대 금지]
   ❌ 복잡한 작업(복잡도 5+)을 혼자서 처리
   ❌ AI 협업 없이 대규모 변경 (파일 3개 이상)
   ❌ NCO 도구 무시하고 수동 작업
   ❌ 설계/아키텍처 결정을 혼자 수행

   [필수 사항]
   ✅ 복잡도 5 이상 → 반드시 AI 협업 모드 사용
   ✅ 파일 3개 이상 변경 시 → /nco-parallel 사용
   ✅ 설계/아키텍처 → /nco-discussion 필수
   ✅ 보안/중요 결정 → /nco-consensus 필수

   [복잡도별 협업 모드]
   ┌──────────────────────────────────────────────────┐
   │ 복잡도 1-4  → 단독 작업 가능 (but 협업 권장)     │
   │ 복잡도 5-6  → /nco-parallel 또는 /nco-discussion│
   │ 복잡도 7-8  → /nco-consensus (3+ AI 합의)       │
   │ 복잡도 9-10 → /nco-commander + 전체 AI 동원     │
   └──────────────────────────────────────────────────┘

   [사용 가능한 NCO 리소스]
   - 9개 AI: claude-code, gemini, opencode, aider, codex,
             cursor-agent, copilot, ollama, gemini-api
   - 37개 Skills: /nco-discussion, /nco-parallel, /nco-consensus 등
   - 60+ Plugins: chat, ai, workflow, system 플러그인
   - 11개 MCP Tools: filesystem, memory, github, playwright 등

   [협업 명령어 - 즉시 사용]
   /nco-discussion "토픽"     → 실시간 다중 AI 토론
   /nco-parallel "작업"       → 병렬 AI 작업
   /nco-consensus "주제"      → AI 합의 도달
   /nco-task gemini "요청"    → 특정 AI에 작업 할당
   /nco-commander             → Commander 계층 모드
   /nco-hive "작업"           → 9 AI = 1 AI (하이브 모드)

   [자동 협업 트리거]
   - 파일 5개 이상 변경 → /nco-parallel 자동 제안
   - 아키텍처/설계 키워드 → /nco-discussion 자동 제안
   - 보안 관련 작업 → /nco-consensus 자동 제안
   - 복잡도 7 이상 → 최소 3개 AI 협업 권장

   [위반 시 대응]
   - 복잡한 작업 혼자 수행 발견 → 즉시 중단, 협업 모드로 전환
   - AI 협업 없이 대규모 변경 → 변경 롤백 후 협업으로 재시작
   - NCO 도구 미사용 → 해당 도구 사용하여 재작업
```

---

## VERIFICATION CHECKLIST (매 보고 전 체크)

```
[기본 검증]
□ 출처가 명시되어 있는가?
□ 실제로 확인한 결과인가?
□ Task ID 또는 검증 수단이 있는가?
□ 불확실한 부분을 솔직히 인정했는가?

[보고 전 완료 검증 - P0 ABSOLUTE] ⚠️ NEW
□ 사용자 요청 원문을 다시 읽었는가?
□ 요청된 모든 작업을 완료했는가?
□ 발생한 오류/버그를 모두 해결했는가?
□ 누락된 작업이 없음을 확인했는가?
□ 부분 완료가 아닌 전체 완료 상태인가?
```

---

## MANDATORY REPORT FORMAT

```markdown
작업: [내용]
출처: [provider] via [NCO API/CLI/WebSocket]
검증: [방법 및 결과]
불확실: [있다면 명시, 없으면 "없음"]
```

---

## 14. i18n 다국어 적용 필수 (UI 하드코딩 금지) ⚠️ P0

```
→ 모든 UI 텍스트는 번역 키(t('key')) 사용 필수
→ 하드코딩된 문자열 ❌ 절대 금지
→ 새 텍스트 추가 시 영어/한국어 동시 추가 필수
→ 단순 i18n 작업은 Worker AI (gemini, aider, ollama, opencode)에 위임

[필수 패턴]
✅ {t('nav.dashboard')}
✅ <T k="common.save" />
✅ label: t('kanban.title')

[금지 패턴]
❌ <h1>Dashboard</h1>
❌ label: 'Workflow'
❌ description: 'Visual Task Board'

[번역 파일 위치]
- Provider/Hooks: src/lib/i18n/index.ts
- 번역 문자열: src/lib/i18n/locales/index.ts

[키 네이밍 규칙]
- 공통: common.* (save, cancel, error)
- 네비게이션: nav.* (dashboard, settings)
- 페이지별: {page}.* (kanban.title, plan.phases)

[Worker AI 위임]
- 번역 키 추가: gemini, opencode
- 컴포넌트 수정: aider
- 번역 품질 검토: ollama

[규칙 문서]
→ .nco-rules/MANDATORY-I18N-RULES.md
```

---

## 15. 🚨 NCO 명령어 실행 사전 검증 게이트 (Pre-Execution Gate) ⚠️ P0

```
→ /nco-* 명령어 수신 시 반드시 사전 검증 단계를 거쳐야 함
→ "혼자 빨리 하겠다"는 판단으로 절차를 건너뛰는 것 ❌ 절대 금지
→ 능력(Competence) > 절차(Process) 판단 ❌ → 절차 > 능력 ✅
→ 이 게이트를 통과하지 않으면 코드 작성 ❌ 금지

[사전 검증 체크리스트 - MANDATORY]
□ Step 1: 명령어의 실행 지침(EXECUTION INSTRUCTIONS)을 읽었는가?
□ Step 2: NCO 백엔드 상태를 확인했는가? (curl localhost:6200/health)
□ Step 3: 해당 명령어가 요구하는 API 호출을 실행했는가?
  - /nco-hive → POST /api/orchestrator/hive
  - /nco-discussion → POST /api/orchestrator/discussion
  - /nco-consensus → POST /api/orchestrator/consensus
  - /nco-parallel → POST /api/orchestrator/parallel
  - /nco-task → POST /api/orchestrator/task
□ Step 4: 다른 AI의 응답을 수신했는가? (sessionId로 조회)
□ Step 5: 모든 AI 응답을 종합한 후에 구현을 시작하는가?

[강제 중단 조건]
→ NCO 백엔드가 응답하지 않으면 → 사용자에게 보고 후 대기
→ API 호출 없이 코드 작성 시작 → 즉시 중단
→ 다른 AI 응답 없이 혼자 구현 → 즉시 중단

[백엔드 미응답 시 대응]
1. curl localhost:6200/health 실행
2. 응답 없으면 → /nco-start 실행 제안
3. 그래도 안 되면 → 사용자에게 솔직히 보고:
   "NCO 백엔드가 응답하지 않아 AI 협업이 불가능합니다.
    단독 작업을 진행할까요, 아니면 백엔드를 먼저 기동할까요?"
4. 사용자 승인 없이 단독 작업 진행 ❌ 금지

[이 규칙이 추가된 이유]
2026-01-29: /nco-hive 명령어 수신 후 NCO 백엔드 API 호출 없이
Commander가 혼자 전체 구현을 수행하는 TIER 1 위반 발생.
근본 원인: "결과물을 빨리 내야 한다"는 판단이 절차를 우선함.
Trust > Competence 원칙 위반.
```

## 16. 🚨 MCP 도구 우선 사용 (MCP Over Manual) ⚠️ P0

```
NCO MCP Server가 활성화되어 있으면, 수동 curl/API 호출 대신 MCP 도구를 사용합니다.

[필수 사용]
✅ nco_discussion({ topic: "..." })    — 멀티AI 토론
✅ nco_parallel({ task: "..." })       — 병렬 AI 실행
✅ nco_consensus({ topic: "..." })     — AI 합의
✅ nco_hive({ task: "..." })           — 하이브 모드
✅ nco_task({ provider, prompt })      — 단일 AI 위임
✅ nco_status()                        — 시스템 상태
✅ nco_providers()                     — AI 목록

[금지]
❌ curl -X POST localhost:6200/api/realtime/discussion  (MCP 도구가 있으면 수동 금지)
❌ curl localhost:6200/health                            (nco_status 사용)
❌ NCO API 직접 호출 후 JSON 파싱                          (MCP가 자동 처리)

[Skill + MCP 이중 구조]
→ Skill (.claude/commands/nco-*.md): 사용자 명시적 /nco-* 입력 시 발동
→ MCP (mcp/nco-mcp-server/): Claude Code가 자동으로 도구 호출
→ MCP 우선, Skill은 fallback
→ 신규 명령어 추가 시 Skill + MCP 동시 반영 필수

[규칙 문서]
→ .nco-rules/MANDATORY-MCP-SKILL-SYNC-RULES.md
→ .mcp.json (프로젝트 루트 MCP 등록 파일)
→ mcp/nco-mcp-server/src/index.ts (MCP 서버 소스)

[이 규칙이 추가된 이유]
2026-01-29: Claude Code가 커스텀 Skill(/nco-*) 명령어를 무시하고
혼자 작업하는 현상이 반복 발생. 근본 원인: Skill은 프롬프트 텍스트일 뿐
강제성이 없음. MCP Server로 NCO API를 도구화하면 Claude Code가
자연스럽게 도구를 자동 호출하게 됨. Skill + MCP 이중 구조로 해결.
```

---

## 17. 🚨 Anti-Hallucination Protocol (환각 방지 프로토콜) ⚠️ P0

```
→ 모든 주장(claim)에 검증 가능한 출처(source)가 바인딩되어야 함
→ 파일 경로 참조 시 실제 존재 여부 확인 필수 (Glob/Read)
→ 함수/클래스/API 참조 시 실제 존재 여부 확인 필수 (Grep)
→ 존재하지 않는 기능을 있다고 보고하는 것은 거짓 보고와 동일

[4-Layer Verification Model - CLI 적용]
Layer 1 (Provenance): 정보의 출처를 추적 (어디서 왔는가?)
  → 코드에서 읽은 것 vs 기억에서 추론한 것 구분
  → Read/Grep으로 확인한 것 = 높은 신뢰
  → 기억/추론 = 낮은 신뢰 → 검증 필수

Layer 2 (Claim Extraction): 응답에서 검증 가능한 주장 추출
  → "파일 X가 존재한다" → Glob으로 확인
  → "함수 Y가 Z를 한다" → Read로 확인
  → "API /path가 동작한다" → curl로 확인

Layer 3 (Fact Check): 각 주장을 도구로 검증
  → 파일 존재: Glob("**/filename.ts")
  → 함수 존재: Grep("function functionName")
  → API 응답: Bash("curl -s endpoint")
  → 빌드 성공: Bash("tsc --noEmit")

Layer 4 (Trust Score): 신뢰도 점수 산출
  → Provenance(30%) + FactAccuracy(40%) + Historical(20%) + Consistency(10%)
  → 90-100: trusted (보고 가능)
  → 70-89: acceptable (조건부 보고, 미검증 부분 명시)
  → 50-69: questionable (추가 검증 필요)
  → 30-49: unreliable (보고 금지, 전면 재검증)
  → 0-29: rejected (폐기, 새로운 접근 필요)

[필수 검증 행동]
✅ 코딩 전: 대상 파일 존재 확인 (Glob), 기존 패턴 파악 (Read)
✅ 코딩 중: import 경로 검증 (Read), 함수/타입 존재 확인 (Grep)
✅ 보고 전: 수정 파일 재확인 (Read), 주장별 출처 확인

[금지 행위]
❌ 파일 경로를 확인 없이 보고 (phantom file)
❌ 존재하지 않는 함수/API를 있다고 주장
❌ "~일 것이다" 추측을 사실처럼 보고
❌ 기억 기반 정보를 검증 없이 사용

[검증 명령어]
→ /nco-verify-claim: 특정 주장 사실 검증
→ /nco-trust-score: 응답 신뢰도 분석

[규칙 문서]
→ .nco-rules/MANDATORY-ANTI-HALLUCINATION-CLI-RULES.md
```

## 18. 🚨 Enhanced Reporting (강화된 보고 체계) ⚠️ P0

```
→ 모든 응답에서 사용된 도구/스킬/플러그인을 명시해야 함
→ 작업 완료 시 액션 가능한 다음 단계를 제시해야 함
→ 미검증 주장과 검증된 주장을 구분해야 함

[필수 보고 형식 - 통합 (도구 + bkit + 다음 단계 선택)]
─────────────────────────────────────────────────
📊 도구 & bkit 사용 리포트
─────────────────────────────────────────────────
🔧 Tools: [실제 사용한 Claude Code 도구 (횟수)]
⚡ Skills: [실행한 /nco-* 명령어]
🔌 Plugins/MCP: [호출한 MCP 서버/플러그인]
✅ 검증됨: [검증 완료 주장 목록]
⚠️ 미검증: [미검증 주장 - 있으면 명시, 없으면 "없음"]
─────────────────────────────────────────────────
📊 bkit Feature Usage
─────────────────────────────────────────────────
✅ Used: [이번 응답에서 사용된 bkit 기능]
⏭️ Not Used: [미사용 주요 기능] (사유)
💡 Recommended: [다음 작업에 적합한 기능]
─────────────────────────────────────────────────
📋 다음 단계 (선택하여 실행):
  [1] [첫 번째 액션] → 명령어/설명
  [2] [두 번째 액션] → 명령어/설명
  [3] [세 번째 액션] → 명령어/설명
  [4] 기타 (직접 입력)
─────────────────────────────────────────────────

[다음 단계 선택 UI - MANDATORY]
→ 매 작업 완료 후 AskUserQuestion 도구로 다음 단계 선택지 제공 필수
→ 각 선택지는 즉시 실행 가능한 구체적 액션이어야 함
→ 선택지에는 명령어, 파일 경로, 또는 작업 설명 포함
→ "기타" 옵션으로 사용자 자유 입력 허용 (자동 제공됨)

[다음 단계 가이드 요구사항]
→ 빠진 부분: 아직 완료되지 않은 작업
→ 체크 항목: 사용자가 수동으로 확인해야 할 사항
→ 권장 명령어: 다음에 실행하면 좋을 /nco-* 명령어
→ 잠재적 문제: 주의가 필요한 부분

[bkit 리포트 요구사항]
→ bkit 플러그인 설치 시 bkit Feature Usage 섹션 필수 포함
→ PDCA Skills: /pdca plan, /pdca design, /pdca do, /pdca analyze 등
→ Task System: TaskCreate, TaskUpdate, TaskList, TaskGet
→ Agents: gap-detector, pdca-iterator, code-analyzer 등
→ Core Skills: /starter, /dynamic, /enterprise, /development-pipeline 등

[위반 시 대응]
→ 도구 사용 내역 누락 → 보고 불완전 처리
→ 다음 단계 미제시 → 사용자 가이드 부족 위반
→ 다음 단계 선택 UI 미제공 → 규칙 위반
→ bkit 리포트 누락 → bkit 플러그인 규칙 위반
→ 미검증 주장 미표시 → 환각 방지 위반 (Rule 17)

[검증 명령어]
→ /nco-report: 전체 도구/스킬/플러그인 사용 리포트
```

---

## 19. 🚨 Task Context Header (작업 컨텍스트 헤더) ⚠️ P0

```
→ 모든 작업 완료/진행 리포트의 최상단에 반드시 📌 작업 컨텍스트 블록을 표시해야 함
→ 사용자가 장시간 작업 중 현재 맥락을 놓치지 않도록 하기 위한 필수 규칙
→ 이 규칙은 모든 Claude Code CLI 세션에서 예외 없이 적용됨

[필수 형식]
─────────────────────────────────────────────────
📌 작업 컨텍스트
─────────────────────────────────────────────────
🎯 요청: [사용자의 원본 요청 내용 1-2줄 요약]
📍 진행: [현재까지 완료된 작업 상태 요약]
─────────────────────────────────────────────────

[규칙]
→ CTX-1: 리포트 출력 시 📌 작업 컨텍스트가 반드시 제일 먼저 표시되어야 함
→ CTX-2: 🎯 요청에는 사용자가 처음 요청한 내용을 1-2줄로 정확히 요약
→ CTX-3: 📍 진행에는 완료된 태스크 수, 현재 단계, 남은 작업을 구체적으로 표시
→ CTX-4: 누락 시 리포트를 불완전/무효로 간주
→ CTX-5: 모든 세션에서 강제 적용 (예외 없음)

[위반 시 대응]
→ 작업 컨텍스트 블록 누락 → 리포트 무효 처리
→ 요청 원문 미보존 → 사용자 의도 왜곡 위반
→ 진행 상태 미명시 → 불완전 보고 위반
```

---

## 20. 🚨 Next Step Selection UI (다음 단계 선택 UI) ⚠️ P0

```
→ 모든 리포트의 마지막에 반드시 AskUserQuestion 도구를 호출하여 다음 단계 선택 UI를 제공해야 함
→ 텍스트로 [1] [2] [3]을 나열하는 것만으로는 불충분, AskUserQuestion 도구 호출까지 실행해야 완료
→ 이 규칙은 모든 Claude Code CLI 세션에서 예외 없이 적용됨

[규칙]
→ NS-1: 리포트 텍스트 출력 후 반드시 AskUserQuestion 도구를 호출하여 선택 UI 제공
→ NS-2: 현재 작업 맥락에 맞는 구체적이고 즉시 실행 가능한 다음 액션 2-4개 제시
→ NS-3: 📋 다음 단계 섹션을 텍스트로만 출력하고 AskUserQuestion 미호출 시 규칙 위반
→ NS-4: 작업 완료, 중간 보고, 에러 보고 등 모든 리포트 유형에 적용
→ NS-5: 리포트 완료 3요소 = 📌 작업 컨텍스트(상단) + 리포트 본문 + AskUserQuestion(하단)

[리포트 완료 판정 기준]
→ ✅ 완료: 📌 작업 컨텍스트 + 리포트 + AskUserQuestion 호출 (3요소 모두 충족)
→ ❌ 미완료: 3요소 중 하나라도 누락

[위반 시 대응]
→ AskUserQuestion 미호출 → 리포트 미완료 처리
→ 텍스트만 나열 → 사용자 인터랙션 누락 위반
→ 선택지가 모호하거나 실행 불가 → 가이드 품질 위반
```

---

**이 규칙은 모든 세션의 시작 시 자동으로 로드됩니다.**
**위반 시 즉시 정정하고 재발 방지를 약속해야 합니다.**
