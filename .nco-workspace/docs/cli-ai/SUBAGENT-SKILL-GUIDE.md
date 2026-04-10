# Claude Subagent Orchestration - CLI AI 가이드

## 개요

이 스킬을 사용하면 모든 CLI AI (Gemini, Ollama, Codex, Copilot, Cursor 등)가 Claude Code 서브에이전트를 생성하고 제어할 수 있습니다.

---

## 빠른 시작

### 1. CLI 스크립트 사용

```bash
# 환경 변수 설정 (각 AI에서)
export NCO_API_URL="http://localhost:6260"
export NCO_CALLER="gemini"  # 또는 ollama, codex, copilot, cursor

# 서브에이전트 생성
./scripts/nco-subagent.sh spawn Explore "src/ 폴더 구조 분석"

# 상태 확인
./scripts/nco-subagent.sh status <agent-id>

# 결과 조회
./scripts/nco-subagent.sh list
```

### 2. REST API 직접 호출

```bash
# 서브에이전트 생성
curl -X POST http://localhost:6260/api/subagent/spawn \
  -H "Content-Type: application/json" \
  -d '{
    "type": "Explore",
    "prompt": "React 컴포넌트 구조 분석",
    "caller": "gemini"
  }'

# 응답: {"success":true,"agentId":"abc123","status":"pending"}

# 결과 확인 (3-5초 후)
curl "http://localhost:6260/api/subagent/status?id=abc123"
```

---

## 각 AI별 사용 예시

### Gemini CLI

```python
import subprocess
import json

def spawn_claude_agent(prompt, agent_type="Explore"):
    """Gemini에서 Claude 서브에이전트 생성"""
    result = subprocess.run([
        "curl", "-s", "-X", "POST",
        "http://localhost:6260/api/subagent/spawn",
        "-H", "Content-Type: application/json",
        "-d", json.dumps({
            "type": agent_type,
            "prompt": prompt,
            "caller": "gemini"
        })
    ], capture_output=True, text=True)
    return json.loads(result.stdout)

# 사용
result = spawn_claude_agent("보안 취약점 분석")
print(f"Agent ID: {result['agentId']}")
```

### Ollama CLI

```bash
# Ollama 모델에서 사용할 수 있는 함수
nco_spawn_agent() {
    local type="${1:-Explore}"
    local prompt="$2"

    curl -s -X POST "http://localhost:6260/api/subagent/spawn" \
        -H "Content-Type: application/json" \
        -d "{\"type\":\"$type\",\"prompt\":\"$prompt\",\"caller\":\"ollama\"}"
}

# 사용
nco_spawn_agent "Explore" "의존성 그래프 생성"
```

### Codex/Copilot (JavaScript)

```javascript
async function spawnClaudeAgent(prompt, type = 'Explore') {
    const response = await fetch('http://localhost:6260/api/subagent/spawn', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            type,
            prompt,
            caller: 'codex' // 또는 'copilot'
        })
    });
    return response.json();
}

// 사용
const result = await spawnClaudeAgent('API 엔드포인트 문서화');
console.log('Agent ID:', result.agentId);

// 결과 확인
async function checkStatus(agentId) {
    const response = await fetch(`http://localhost:6260/api/subagent/status?id=${agentId}`);
    return response.json();
}
```

### Cursor Agent

```typescript
interface SubagentResponse {
    success: boolean;
    agentId: string;
    status: string;
    result?: string;
}

async function delegateToClaude(task: string): Promise<SubagentResponse> {
    const response = await fetch('http://localhost:6260/api/subagent/spawn', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            type: 'general-purpose',
            prompt: task,
            caller: 'cursor-agent'
        })
    });

    const result = await response.json();

    // 완료될 때까지 폴링
    while (true) {
        await new Promise(r => setTimeout(r, 2000));
        const status = await fetch(`http://localhost:6260/api/subagent/status?id=${result.agentId}`);
        const statusData = await status.json();

        if (statusData.status === 'completed') {
            return statusData;
        }
    }
}
```

---

## 서브에이전트 타입

| 타입 | 모델 | 용도 | 도구 |
|------|------|------|------|
| `Explore` | Haiku (빠름) | 코드베이스 탐색, 검색 | Read, Grep, Glob, Bash(읽기전용) |
| `Plan` | Sonnet | 구현 계획, 설계 | Read, Glob, Grep, Bash |
| `general-purpose` | Sonnet | 복잡한 멀티스텝 작업 | 모든 도구 |

---

## 병렬 실행

여러 에이전트를 동시에 실행하여 성능을 향상시킵니다.

### JSON 파일 형식

`agents.json`:
```json
{
    "agents": [
        {"type": "Explore", "prompt": "src/ 분석", "id": "src-agent"},
        {"type": "Explore", "prompt": "tests/ 분석", "id": "test-agent"},
        {"type": "Explore", "prompt": "docs/ 분석", "id": "doc-agent"},
        {"type": "Plan", "prompt": "종합 분석 결과 정리", "id": "summary", "depends_on": ["src-agent", "test-agent", "doc-agent"]}
    ],
    "max_concurrent": 4,
    "caller": "gemini"
}
```

### 실행

```bash
# CLI
./scripts/nco-subagent.sh parallel agents.json

# 또는 API
curl -X POST http://localhost:6260/api/subagent/parallel \
  -H "Content-Type: application/json" \
  -d @agents.json
```

---

## 커스텀 에이전트 등록

자주 사용하는 에이전트를 등록하여 재사용합니다.

### CLI로 등록

```bash
./scripts/nco-subagent.sh register code-reviewer \
  "코드 품질 및 보안 리뷰" \
  --tools Read,Grep,Glob \
  --model sonnet
```

### API로 등록

```bash
curl -X POST http://localhost:6260/api/agents/register \
  -H "Content-Type: application/json" \
  -d '{
    "name": "security-auditor",
    "description": "보안 취약점 분석 전문가",
    "tools": ["Read", "Grep", "Glob", "Bash"],
    "model": "sonnet",
    "prompt": "당신은 보안 전문가입니다. OWASP Top 10 취약점을 중심으로 분석합니다."
  }'
```

---

## API 레퍼런스

| 메서드 | 엔드포인트 | 설명 |
|--------|-----------|------|
| `POST` | `/api/subagent/spawn` | 서브에이전트 생성 |
| `POST` | `/api/subagent/parallel` | 병렬 실행 |
| `GET` | `/api/subagent/list` | 에이전트 목록 |
| `GET` | `/api/subagent/status?id=X` | 상태 조회 |
| `POST` | `/api/subagent/stop` | 에이전트 중지 |
| `GET` | `/api/agents` | 등록된 에이전트 목록 |
| `POST` | `/api/agents/register` | 에이전트 등록 |

---

## 모범 사례

1. **명확한 프롬프트**: 구체적인 지시로 정확한 결과 획득
2. **적절한 타입 선택**: 탐색은 `Explore`, 계획은 `Plan`
3. **병렬 활용**: 독립적인 작업은 병렬로 실행
4. **결과 캐싱**: 반복 작업은 결과를 저장하여 재사용
5. **에러 처리**: status 확인 후 실패 시 재시도 로직 구현

---

## 문제 해결

### NCO 서버 연결 실패
```bash
# NCO 서버 상태 확인
curl http://localhost:6260/health

# 서버 시작
npm run nco:start
```

### 에이전트 타임아웃
```bash
# 타임아웃 증가 옵션 사용
curl -X POST http://localhost:6260/api/subagent/spawn \
  -d '{"type":"Plan","prompt":"..","options":{"timeout":600000}}'
```

### 결과가 비어있음
- 프롬프트를 더 구체적으로 작성
- 올바른 에이전트 타입 선택 확인
