# NCO All-AI Subagent Rules (모든 AI 서브에이전트 규칙)

**Priority**: P0 - ABSOLUTE CRITICAL
**Version**: 1.0.0
**Date**: 2025-12-31
**Applies To**: ALL NCO AI Providers (7개 프로바이더)
**Status**: ENFORCED - 즉시 발효

---

## 개요

**모든 NCO AI 프로바이더는 서브에이전트를 생성하고 활용할 수 있어야 합니다.**

이 문서는 7개 AI 프로바이더 모두에게 적용되는 서브에이전트 시스템 규칙을 정의합니다.

---

## 1. 지원 AI 프로바이더

| Provider | Role | Subagent 생성 | Subagent 유형 |
|----------|------|--------------|--------------|
| `claude-code` | Commander | ✅ 가능 | Explore, Plan, general-purpose |
| `gemini` | Supervisor/Worker | ✅ 가능 | Explore, Plan |
| `codex` | Worker | ✅ 가능 | Explore |
| `ollama` | Worker | ✅ 가능 | Explore |
| `copilot` | Worker | ✅ 가능 | Explore |
| `cursor-agent` | Worker | ✅ 가능 | Explore, Plan |
| `aider` | Worker | ✅ 가능 | Explore |

---

## 2. 서브에이전트 유형

### 2.1 Explore Agent (탐색 에이전트)
```yaml
model: haiku
purpose: 빠른 코드베이스 탐색 및 분석
max_concurrent: 4
timeout: 60s
use_cases:
  - 파일 검색
  - 코드 탐색
  - 구조 분석
  - 패턴 찾기
  - 버그 추적
  - 코드 리뷰 (기본)
```

### 2.2 Plan Agent (계획 에이전트)
```yaml
model: sonnet
purpose: 구현 전략 및 아키텍처 설계
max_concurrent: 2
timeout: 180s
use_cases:
  - 설계
  - 계획
  - 아키텍처
  - 구현 전략
  - 리팩토링 계획
```

### 2.3 General-Purpose Agent (범용 에이전트)
```yaml
model: sonnet
purpose: 복잡한 멀티스텝 작업 수행
max_concurrent: 3
timeout: 300s
use_cases:
  - 복잡한 구현
  - 멀티스텝 작업
  - 통합 작업
  - 코드 수정
```

---

## 3. 서브에이전트 생성 API

### 3.1 REST API

```bash
# Spawn Subagent
POST http://localhost:6260/api/subagent/spawn
Content-Type: application/json

{
  "type": "Explore" | "Plan" | "general-purpose",
  "prompt": "작업 설명",
  "caller": "gemini" | "codex" | "ollama" | "claude-code" | "copilot" | "cursor-agent" | "aider",
  "options": {
    "model": "haiku" | "sonnet",
    "timeout": 60000,
    "priority": "normal" | "high"
  }
}

# Response
{
  "success": true,
  "agentId": "agent-abc123",
  "status": "pending"
}
```

### 3.2 상태 확인

```bash
# Check Status
GET http://localhost:6260/api/subagent/status?id=agent-abc123

# Response
{
  "success": true,
  "agentId": "agent-abc123",
  "status": "completed" | "running" | "pending" | "failed",
  "result": "실행 결과...",
  "startedAt": "2025-12-31T10:00:00Z",
  "completedAt": "2025-12-31T10:01:30Z"
}
```

### 3.3 병렬 실행

```bash
# Parallel Agents
POST http://localhost:6260/api/subagent/parallel
Content-Type: application/json

{
  "agents": [
    {"type": "Explore", "prompt": "src/ 분석", "id": "src-agent"},
    {"type": "Explore", "prompt": "tests/ 분석", "id": "test-agent"},
    {"type": "Plan", "prompt": "결과 종합", "id": "summary", "depends_on": ["src-agent", "test-agent"]}
  ],
  "max_concurrent": 4,
  "caller": "gemini"
}
```

---

## 4. 프로바이더별 서브에이전트 생성 코드

### 4.1 Claude Code (TypeScript)

```typescript
// Claude Code - Task 도구 사용
const result = await Task({
  description: "Explore codebase",
  prompt: "src/ 폴더 구조 분석하고 주요 컴포넌트 찾기",
  subagent_type: "Explore",
  model: "haiku"
});
```

### 4.2 Gemini (Python)

```python
import requests
import json

def spawn_subagent(prompt: str, agent_type: str = "Explore") -> dict:
    """Gemini: 서브에이전트 생성"""
    response = requests.post(
        "http://localhost:6260/api/subagent/spawn",
        headers={"Content-Type": "application/json"},
        json={
            "type": agent_type,
            "prompt": prompt,
            "caller": "gemini"
        }
    )
    return response.json()

def wait_for_completion(agent_id: str, timeout: int = 120) -> dict:
    """결과 대기"""
    import time
    start = time.time()
    while time.time() - start < timeout:
        response = requests.get(
            f"http://localhost:6260/api/subagent/status?id={agent_id}"
        )
        data = response.json()
        if data.get("status") in ["completed", "failed"]:
            return data
        time.sleep(2)
    return {"status": "timeout"}

# 사용 예시
result = spawn_subagent("API 엔드포인트 모두 찾기", "Explore")
final = wait_for_completion(result["agentId"])
print(final["result"])
```

### 4.3 Codex (JavaScript)

```javascript
async function spawnSubagent(prompt, type = 'Explore') {
  const response = await fetch('http://localhost:6260/api/subagent/spawn', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      type,
      prompt,
      caller: 'codex'
    })
  });
  return response.json();
}

async function waitForCompletion(agentId, timeout = 120000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    const response = await fetch(
      `http://localhost:6260/api/subagent/status?id=${agentId}`
    );
    const data = await response.json();
    if (['completed', 'failed'].includes(data.status)) {
      return data;
    }
    await new Promise(r => setTimeout(r, 2000));
  }
  return { status: 'timeout' };
}

// 사용 예시
const result = await spawnSubagent('TypeScript 타입 에러 분석');
const final = await waitForCompletion(result.agentId);
console.log(final.result);
```

### 4.4 Ollama (Bash)

```bash
#!/bin/bash
# Ollama: 서브에이전트 생성

nco_spawn_agent() {
    local type="${1:-Explore}"
    local prompt="$2"

    curl -s -X POST "http://localhost:6260/api/subagent/spawn" \
        -H "Content-Type: application/json" \
        -d "{\"type\":\"$type\",\"prompt\":\"$prompt\",\"caller\":\"ollama\"}"
}

nco_wait_completion() {
    local agent_id="$1"
    local timeout="${2:-120}"
    local elapsed=0

    while [ $elapsed -lt $timeout ]; do
        result=$(curl -s "http://localhost:6260/api/subagent/status?id=$agent_id")
        status=$(echo "$result" | jq -r '.status')

        if [ "$status" = "completed" ] || [ "$status" = "failed" ]; then
            echo "$result"
            return 0
        fi

        sleep 2
        elapsed=$((elapsed + 2))
    done

    echo '{"status": "timeout"}'
    return 1
}

# 사용 예시
response=$(nco_spawn_agent "Explore" "로그 파일 분석")
agent_id=$(echo "$response" | jq -r '.agentId')
final=$(nco_wait_completion "$agent_id")
echo "$final" | jq '.result'
```

### 4.5 Copilot (TypeScript)

```typescript
interface SubagentResponse {
  success: boolean;
  agentId: string;
  status: string;
  result?: string;
}

async function delegateToSubagent(
  prompt: string,
  type: 'Explore' | 'Plan' | 'general-purpose' = 'Explore'
): Promise<SubagentResponse> {
  const spawnResponse = await fetch('http://localhost:6260/api/subagent/spawn', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      type,
      prompt,
      caller: 'copilot'
    })
  });

  const { agentId } = await spawnResponse.json();

  // Poll for completion
  const timeout = type === 'Explore' ? 60000 : 180000;
  const start = Date.now();

  while (Date.now() - start < timeout) {
    const statusResponse = await fetch(
      `http://localhost:6260/api/subagent/status?id=${agentId}`
    );
    const data: SubagentResponse = await statusResponse.json();

    if (data.status === 'completed' || data.status === 'failed') {
      return data;
    }

    await new Promise(r => setTimeout(r, 2000));
  }

  return { success: false, agentId, status: 'timeout' };
}

// 사용 예시
const result = await delegateToSubagent('함수 의존성 분석', 'Explore');
```

### 4.6 Cursor Agent (TypeScript)

```typescript
class CursorSubagentClient {
  private baseUrl = 'http://localhost:6260/api/subagent';

  async spawn(prompt: string, type: string = 'Explore'): Promise<string> {
    const response = await fetch(`${this.baseUrl}/spawn`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type,
        prompt,
        caller: 'cursor-agent'
      })
    });
    const { agentId } = await response.json();
    return agentId;
  }

  async getResult(agentId: string): Promise<any> {
    const maxAttempts = 60;
    for (let i = 0; i < maxAttempts; i++) {
      const response = await fetch(`${this.baseUrl}/status?id=${agentId}`);
      const data = await response.json();

      if (data.status === 'completed') return data.result;
      if (data.status === 'failed') throw new Error(data.error);

      await new Promise(r => setTimeout(r, 2000));
    }
    throw new Error('Timeout');
  }

  async execute(prompt: string, type: string = 'Explore'): Promise<string> {
    const agentId = await this.spawn(prompt, type);
    return this.getResult(agentId);
  }
}

// 사용 예시
const client = new CursorSubagentClient();
const result = await client.execute('컴포넌트 구조 분석', 'Explore');
```

### 4.7 Aider (Python)

```python
import requests
import time

class AiderSubagent:
    BASE_URL = "http://localhost:6260/api/subagent"

    def spawn(self, prompt: str, agent_type: str = "Explore") -> str:
        """서브에이전트 생성"""
        response = requests.post(
            f"{self.BASE_URL}/spawn",
            json={
                "type": agent_type,
                "prompt": prompt,
                "caller": "aider"
            }
        )
        return response.json()["agentId"]

    def get_result(self, agent_id: str, timeout: int = 120) -> dict:
        """결과 조회"""
        start = time.time()
        while time.time() - start < timeout:
            response = requests.get(
                f"{self.BASE_URL}/status",
                params={"id": agent_id}
            )
            data = response.json()
            if data["status"] in ["completed", "failed"]:
                return data
            time.sleep(2)
        return {"status": "timeout"}

    def execute(self, prompt: str, agent_type: str = "Explore") -> str:
        """실행 및 결과 반환"""
        agent_id = self.spawn(prompt, agent_type)
        result = self.get_result(agent_id)
        return result.get("result", "")

# 사용 예시
subagent = AiderSubagent()
result = subagent.execute("테스트 커버리지 분석")
print(result)
```

---

## 5. 자동 서브에이전트 생성 규칙

### 5.1 자동 생성 조건

```yaml
auto_spawn_conditions:
  # 복잡도 기반
  - condition: task_complexity >= medium
    action: spawn_explore

  # 파일 수 기반
  - condition: affected_files > 3
    action: spawn_explore

  # 작업 유형 기반
  - condition: task_type in [architecture, design, refactor]
    action: spawn_plan

  # 키워드 기반
  - condition: keyword_match in [분석, 탐색, 찾기, 조사]
    action: spawn_explore

  - condition: keyword_match in [설계, 계획, 아키텍처]
    action: spawn_plan
```

### 5.2 자동 트리거 키워드

```yaml
explore_triggers:
  korean:
    - 탐색, 찾아, 검색, 분석
    - 어디, 무엇, 어떤
    - 버그, 에러, 오류
    - 코드 리뷰, 검토
  english:
    - explore, find, search, analyze
    - where, what, which
    - bug, error, issue
    - code review, inspect

plan_triggers:
  korean:
    - 설계, 계획, 아키텍처
    - 구조, 패턴, 전략
    - 리팩토링, 최적화
  english:
    - design, plan, architecture
    - structure, pattern, strategy
    - refactor, optimize
```

---

## 6. 서브에이전트 협력 워크플로우

### 6.1 단일 프로바이더 워크플로우

```
User Request
    ↓
AI Provider (gemini, codex, etc.)
    ↓
Analyze Task Complexity
    ↓
    ├─ Simple → Direct Response
    │
    └─ Complex → Spawn Subagent(s)
        ↓
        ├─ Explore Agent × N (병렬)
        │   └─ 정보 수집
        │
        ├─ Plan Agent × 1
        │   └─ 전략 수립
        │
        └─ general-purpose Agent × M
            └─ 작업 실행
        ↓
    Aggregate Results
        ↓
    Return to User
```

### 6.2 멀티 프로바이더 협력 워크플로우

```
User Request (Complex Task)
    ↓
Commander (claude-code)
    ↓
Distribute to Multiple AIs
    ├─ gemini → Spawn Explore × 2
    │   └─ src/ 분석, tests/ 분석
    │
    ├─ codex → Spawn Explore × 1
    │   └─ API 분석
    │
    ├─ ollama → Spawn Explore × 1
    │   └─ 성능 분석
    │
    └─ cursor-agent → Spawn Plan × 1
        └─ 종합 계획
    ↓
Aggregate All Results
    ↓
Commander Review
    ↓
Final Response
```

---

## 7. 에러 처리 및 폴백

### 7.1 에러 처리

```yaml
error_handling:
  connection_error:
    action: retry_with_backoff
    max_retries: 3
    backoff: exponential

  timeout:
    action: escalate_or_split
    escalate_to: larger_model
    split_strategy: divide_task

  rate_limit:
    action: fallback_to_local
    fallback_provider: ollama

  agent_failure:
    action: retry_with_different_agent
    alternative_types: [Explore, general-purpose]
```

### 7.2 폴백 전략

```
Agent Failed
    ↓
Check Error Type
    ├─ Timeout → Split Task + Retry
    ├─ Rate Limit → Use Ollama (Local)
    ├─ Model Error → Try Different Model
    └─ Unknown → Escalate to Commander
```

---

## 8. 리소스 관리

### 8.1 동시 실행 제한

```yaml
concurrent_limits:
  global_max: 10
  per_provider:
    claude-code: 3
    gemini: 4
    codex: 3
    ollama: 4  # 로컬, 더 많이 가능
    copilot: 2
    cursor-agent: 2
    aider: 2
```

### 8.2 우선순위 큐

```yaml
priority_queue:
  high:
    - Commander tasks
    - Error recovery
    - User-initiated
  normal:
    - Auto-triggered explores
    - Routine analysis
  low:
    - Background optimization
    - Preemptive analysis
```

---

## 9. 결과 집계 및 보고

### 9.1 결과 집계 방법

```yaml
aggregation_methods:
  merge:
    description: 모든 결과 병합
    use_when: 독립적 탐색 결과

  vote:
    description: 다수결
    use_when: 결정 필요
    threshold: 50%

  consensus:
    description: 합의 도출
    use_when: 중요한 결정
    threshold: 75%

  best_pick:
    description: 최고 품질 선택
    use_when: 대안 중 선택
    criteria: [accuracy, completeness, relevance]
```

### 9.2 보고 형식

```markdown
## 서브에이전트 작업 완료

### 요청자
- Provider: gemini
- Task: 코드베이스 분석

### 생성된 서브에이전트
| ID | Type | Status | Duration |
|----|------|--------|----------|
| agent-001 | Explore | completed | 15s |
| agent-002 | Explore | completed | 22s |
| agent-003 | Plan | completed | 45s |

### 결과 요약
- [주요 발견 사항]

### 집계 방법
- Method: merge
- Confidence: 92%

### 상세 결과
- agent-001: [결과 요약]
- agent-002: [결과 요약]
- agent-003: [결과 요약]
```

---

## 10. CLI 명령어

### 10.1 빠른 참조

```bash
# 서브에이전트 생성
./scripts/nco-subagent.sh spawn Explore "분석 작업"
./scripts/nco-subagent.sh spawn Plan "설계 작업"

# 상태 확인
./scripts/nco-subagent.sh status agent-abc123

# 목록 조회
./scripts/nco-subagent.sh list

# 결과 조회
./scripts/nco-subagent.sh result agent-abc123

# 취소
./scripts/nco-subagent.sh cancel agent-abc123
```

### 10.2 환경 변수

```bash
# 호출자 설정 (필수)
export NCO_CALLER="gemini"  # 또는 codex, ollama 등

# 타임아웃 설정 (선택)
export NCO_SUBAGENT_TIMEOUT=120

# 동시 실행 제한 (선택)
export NCO_MAX_CONCURRENT=4
```

---

## 11. 모니터링 및 로깅

### 11.1 로그 위치

```bash
.nco-workspace/logs/subagent/
├── spawns.log       # 생성 로그
├── completions.log  # 완료 로그
├── errors.log       # 에러 로그
└── metrics.log      # 성능 지표
```

### 11.2 메트릭

```yaml
tracked_metrics:
  - spawn_count
  - success_rate
  - average_duration
  - error_rate
  - provider_distribution
  - concurrent_peak
```

---

## 12. 규칙 위반 처리

| 위반 유형 | 심각도 | 자동 조치 |
|----------|--------|----------|
| 서브에이전트 미사용 (복잡 작업) | P1 | 자동 생성 |
| 동시 실행 제한 초과 | P1 | 큐에 대기 |
| 타임아웃 무시 | P2 | 강제 종료 |
| 결과 미집계 | P1 | 자동 집계 |
| 로깅 누락 | P2 | 경고 |

---

## 참조 문서

| 문서 | 경로 |
|------|------|
| Claude Code NCO-First Rules | `.nco-rules/CLAUDE-CODE-NCO-FIRST-RULES.md` |
| Subagent Trigger Rules | `.nco-rules/cli-ai/NCO-SUBAGENT-TRIGGER-RULES.md` |
| AI Collaboration Modes | `.nco-rules/AI-COLLABORATION-MODES.md` |
| Communication Methods | `.nco-rules/NCO-COMMUNICATION-METHODS.md` |

---

**모든 NCO AI 프로바이더는 이 규칙을 준수하여 서브에이전트를 효율적으로 활용해야 합니다.**
