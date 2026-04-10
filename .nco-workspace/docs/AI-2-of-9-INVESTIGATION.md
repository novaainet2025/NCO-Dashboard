# AI 2/9 응답 원인 조사 가이드

**목적:** 대시보드에서 "2/9"처럼 사용 가능 AI가 2개만 표시될 때 원인 파악 및 점검 절차.

---

## 1. "X/9" 표시가 나오는 위치

| 위치 | 출처 |
|------|------|
| **AIStatusBar** (컴팩트) | `src/components/ai/AIStatusBar.tsx` |
| 표시 식 | `${availableCount}/${summary.total}` |
| **availableCount** | `summary.idle + summary.working` (useNCOAIStatus) |
| **summary.total** | 9 (전체 프로바이더 수) |

즉, **idle 또는 working** 상태인 프로바이더 수만 availableCount로 쓰이고, 나머지는 offline/rate_limited/error로 간주됩니다.

---

## 2. 데이터 흐름

```
NCO Gateway (6200)
  GET /api/daemons        → 어떤 데몬이 실행 중인지
  GET /api/queues/status  → 큐 대기/활성
        ↓
vite-ai-live-status-plugin (Vite Dev Server)
  fetchNCOStatus() → getStatusData()
  GET /api/ai-providers/status  → 대시보드가 호출
  GET /api/ai-providers/enabled → DiscussionLobby 등이 호출
        ↓
useNCOAIStatus (Dashboard)
  /api/ai-providers/status 응답 → providers
  calculateAIStatusSummary(providers) → summary (idle, working, offline, …)
        ↓
AIStatusBar: availableCount = summary.idle + summary.working
```

- **2/9** = NCO/플러그인 기준으로 **idle 또는 working**으로 판단된 프로바이더가 2개뿐이라는 뜻입니다.

---

## 3. 점검 체크리스트

### 3.1 NCO Gateway 상태

```bash
# Gateway 동작 여부
curl -s http://localhost:6200/health | jq .

# 데몬 목록 (어떤 AI 워커가 올라와 있는지)
curl -s http://127.0.0.1:6200/api/daemons | jq .
```

- `daemons` 배열에서 **status === "online"** 인 항목 수가 곧 “연결된” AI 수에 해당합니다.
- 온라인 데몬이 2개뿐이면 대시보드에서도 2/9로 보이는 것이 정상입니다.

### 3.2 Vite 플러그인 (대시보드 측)

- **플러그인:** `plugins/vite-ai-live-status-plugin.ts`
- **NCO 호출:** `fetchNCOStatus()` → `http://127.0.0.1:6200/api/daemons` + `http://127.0.0.1:6200/api/queues/status`
- **타임아웃:** 500ms. NCO가 느리면 실패하고, 그때는 `ncoStatus === null`이 되어 **모든 프로바이더가 offline**으로 나올 수 있음 (이 경우 0/9에 가깝게 보일 수 있음).

### 3.3 프로바이더 ↔ 데몬 매핑

플러그인 내 `getProviderDaemonPattern()`:

- claude-code → `claude` (nco-claude-worker)
- gemini, gemini-api, codex, ollama, copilot, cursor-agent, aider, opencode → 이름 그대로 또는 `cursor` 등으로 매핑

NCO에서 실제로 띄운 데몬 이름이 위 패턴과 맞지 않으면 해당 프로바이더는 **offline**으로만 나옵니다.

### 3.4 useNCOAIStatus 쪽

- **파일:** `src/hooks/useNCOAIStatus.ts`
- **요청:** `/api/ai-providers/status` (Vite 플러그인이 NCO 결과를 가공해 제공)
- **요약:** `calculateAIStatusSummary(providers)` → `summary.idle`, `summary.working`, `summary.total` 등

여기서는 이미 플러그인이 넘겨준 `providers`를 그대로 요약하므로, **2/9의 근본 원인은 NCO 데몬 상태와 플러그인 로직**입니다.

---

## 4. 가능한 원인 정리

| 현상 | 가능한 원인 |
|------|-------------|
| 2/9로 고정 | NCO에서 실제로 **2개 데몬만** online (나머지 7개 미기동/크래시) |
| 0/9 | NCO Gateway 비기동, 또는 타임아웃(500ms)으로 fetchNCOStatus 실패 |
| 9/9가 안 나옴 | 일부 데몬만 기동했거나, 데몬 이름이 `getProviderDaemonPattern`과 불일치 |

---

## 5. 권장 조치

1. **NCO 엔진에서 9개 워커 기동 여부 확인**  
   - `/opt/neural-cli-orchestrator` 또는 사용 중인 NCO 설정에서 9개 AI 워커가 실제로 기동 중인지 확인.
2. **`curl http://127.0.0.1:6200/api/daemons`**  
   - `status === "online"` 인 개수가 대시보드의 availableCount와 일치하는지 확인.
3. **타임아웃 이슈**  
   - NCO가 500ms 안에 응답하지 않으면 플러그인이 실패하고, 모든 프로바이더가 offline으로 나올 수 있음. 필요 시 플러그인 타임아웃/재시도 정책 검토.

---

**문서 위치:** `.nco-workspace/docs/AI-2-of-9-INVESTIGATION.md`  
**관련 파일:**  
- `src/components/ai/AIStatusBar.tsx`  
- `src/hooks/useNCOAIStatus.ts`  
- `plugins/vite-ai-live-status-plugin.ts`

---

## 6. 실제 점검 결과 (2026-02-01)

| 항목 | 결과 |
|------|------|
| `curl http://127.0.0.1:6200/health` | `{"status":"healthy","version":"2.1.0","services":{"redis":"connected","queues":9}}` |
| `curl http://127.0.0.1:6200/api/daemons` | **9개 데몬 모두 `status: "online"`** (gemini, gemini-api, codex, ollama, claude-code, copilot, cursor-agent, aider, opencode) |

**결론:** NCO Gateway가 기동 중이고 9개 워커가 모두 online이면 대시보드에서 **9/9**로 표시되는 것이 정상이다. **2/9**가 나오는 경우는 (1) NCO 미기동/타임아웃, (2) Vite 플러그인 500ms 타임아웃으로 fetch 실패, (3) 특정 환경에서 데몬 일부만 기동한 경우를 점검하면 된다.
