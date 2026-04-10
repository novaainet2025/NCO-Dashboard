# Ollama CLI 작업 규칙

> **CLI**: `ollama`
> **Provider ID**: `ollama`
> **타입**: 로컬 LLM Runner
> **실행 환경**: Windows (WSL을 통해 호출)
> **작성일**: 2025-01-13
> **버전**: 1.0.0

---

## 🌐 GLOBAL RULES FIRST (MANDATORY)

**BEFORE reading this file, you MUST read:**

```
1. .nco-rules/NCO-GLOBAL-FIRST-RULES.md     ← READ THIS FIRST!
2. .nco-workspace/config/collaboration-first-defaults.json
3. .nco-workspace/config/auto-verification-workflow.json
```

### Key Global Rules Summary:

| Rule | Default |
|------|---------|
| Collaboration Mode | **ALWAYS ON** (not optional) |
| Auto-Verification | **ENABLED** (parallel) |
| Cross-Validation | **REQUIRED** (different AI) |
| Solo Work | **FORBIDDEN** (unless --solo flag) |
| Status Broadcast | **MANDATORY** |

**Violation of global rules = P0 issue + work nullified**

---

## 📋 개요

이 문서는 Ollama CLI를 NCO (Neural CLI Orchestrator) 환경에서 사용할 때 준수해야 하는 규칙을 정의합니다. Ollama는 로컬에서 실행되는 LLM 도구이므로, 네트워크 rate limit 대신 **리소스 기반 제한**과 **실행 환경 관리**가 핵심입니다.

---

## 🚨 필수 사전 확인 문서

작업 시작 전 **반드시** 다음 문서를 읽어야 합니다:

1. **Ollama CLI Reference**: `.nco-workspace/docs/cli-ai/OLLAMA-CLI-REFERENCE.md`
2. **Ollama NCO Integration**: `.nco-workspace/docs/cli-ai/OLLAMA-NCO-INTEGRATION.md`
3. **Ollama Rate Limit Policy**: `.nco-workspace/docs/cli-ai/OLLAMA-RATE-LIMIT.md`
4. **Ollama Config**: `.nco-workspace/config/cli-ai/ollama-config.json`
5. **AI Rate Limit Policies**: `.nco-workspace/docs/cli-ai/AI-RATE-LIMIT-POLICIES.md`
6. **Subagent Trigger Rules**: `.nco-rules/cli-ai/NCO-SUBAGENT-TRIGGER-RULES.md` (Auto-trigger)

**⚠️ 문서 확인 없이 작업 시작 금지 - 위반 시 작업 실패**
**⚠️ Subagent 키워드 감지 시 스킬 자동 로드 필수**

---

## Kanban Usage Rules - MANDATORY

**Full rules:** `.nco-rules/KANBAN-BOARD-RULES.md`

### Required Fields (작업 생성 시 필수)
| Field | Example | Note |
|-------|---------|------|
| `title` | `TEST-1: 로컬 테스트` | PREFIX-NUMBER 형식 |
| `workspace` | `NCO-Dashboard` | `default` ❌ 금지 |
| `assignedTo` | `ollama` | AI 필수 지정 |

### Checklist:
- [ ] statuses: `pending`, `in_progress`, `blocked`, `completed`
- [ ] fix errors before retry; avoid infinite loops
- [ ] `Run Parallel` only for parallelizable tasks
- [ ] group by `workspace` + `sessionId/sessionName`

---

## Plan Usage Rules

Follow plan creation and sync rules:
- `.nco-rules/PLAN-BOARD-RULES.md`
- `docs/plan-usage.md`

Checklist:
- [ ] create a plan before execution
- [ ] record AI distribution and collaboration mode
- [ ] link tasks and keep status synced
- [ ] keep plan fields detailed

---

## 1. 실행 환경 규칙

### 1.1 Windows 경로 관리

Ollama는 Windows에 설치되어 있으므로, WSL에서 호출할 때는 **Windows 경로**를 사용해야 합니다.

#### ✅ 올바른 실행 경로

```bash
# Ollama 실행 파일 경로
OLLAMA_EXE="/mnt/c/Users/lovecat/AppData/Local/Programs/Ollama/ollama.exe"

# 모델 저장소 경로
OLLAMA_MODELS="/mnt/c/Users/lovecat/.ollama"
```

#### ❌ 금지 사항

```bash
# ❌ WSL ollama 명령어 사용 금지 (WSL에 설치되지 않음)
ollama run llama2  # 작동하지 않음

# ❌ 상대 경로 사용 금지
../Ollama/ollama.exe  # 절대 경로 사용 필수

# ❌ 경로 검증 없이 실행 금지
# 실행 전 반드시 파일 존재 확인 필요
```

#### ✅ 경로 검증 규칙

**실행 전 반드시 다음을 확인:**

```bash
# 1. 실행 파일 존재 확인
if [ ! -f "$OLLAMA_EXE" ]; then
  echo "Error: Ollama executable not found at $OLLAMA_EXE" >&2
  exit 1
fi

# 2. 실행 권한 확인
if [ ! -x "$OLLAMA_EXE" ]; then
  echo "Error: Ollama executable is not executable" >&2
  exit 1
fi

# 3. 모델 디렉토리 확인 (선택적)
if [ ! -d "$OLLAMA_MODELS" ]; then
  echo "Warning: Ollama models directory not found" >&2
fi
```

### 1.2 WSL to Windows 실행 규칙

#### ✅ 경로에 공백 처리

```bash
# 올바른 공백 처리 (따옴표 사용)
"/mnt/c/Program Files/Ollama/ollama.exe" run llama2

# 변수 사용 시
OLLAMA_PATH="/mnt/c/Users/lovecat/AppData/Local/Programs/Ollama/ollama.exe"
"$OLLAMA_PATH" run llama2
```

#### ✅ 환경 변수 전달

```bash
# Windows 환경 변수 설정 (필요시)
export OLLAMA_HOST="127.0.0.1:11434"
export OLLAMA_MODELS="/mnt/c/Users/lovecat/.ollama"
```

#### ✅ 입출력 리다이렉션

```bash
# 표준 입력으로 프롬프트 전달
echo "$PROMPT" | "$OLLAMA_EXE" run llama2

# 파일로부터 입력
cat input.txt | "$OLLAMA_EXE" run llama2 > output.txt

# Here-document 사용
"$OLLAMA_EXE" run llama2 <<EOF
$PROMPT
EOF
```

---

## 2. Rate Limit 정책 (리소스 기반)

Ollama는 로컬 실행이므로 **네트워크 rate limit이 없습니다**. 대신 **리소스 제한**을 관리해야 합니다.

### 2.1 리소스 제한 유형

| 제한 유형 | 감지 방법 | 쿨다운 시간 |
|----------|---------|-----------|
| **메모리 부족** | `out of memory`, `OOM` | 5초 |
| **모델 오버로드** | `overloaded`, `model busy` | 5초 |
| **타임아웃** | `timeout`, `ETIMEDOUT` | 5초 |
| **서버 미실행** | `connection refused`, `ECONNREFUSED` | 10초 |
| **GPU 메모리 부족** | `CUDA out of memory` | 10초 |

### 2.2 리소스 제한 감지 규칙

#### ✅ 에러 메시지 파싱

```typescript
function isOllamaResourceError(error: Error): boolean {
  const message = error.message.toLowerCase();

  // 메모리 부족 패턴
  const memoryPatterns = [
    'out of memory',
    'oom',
    'cuda out of memory',
    'memory allocation failed'
  ];

  // 모델 오버로드 패턴
  const overloadPatterns = [
    'overloaded',
    'model busy',
    'too many requests',
    'model is loading'
  ];

  // 연결 실패 패턴
  const connectionPatterns = [
    'connection refused',
    'econnrefused',
    'server not available',
    'cannot connect to ollama'
  ];

  return (
    memoryPatterns.some(p => message.includes(p)) ||
    overloadPatterns.some(p => message.includes(p)) ||
    connectionPatterns.some(p => message.includes(p))
  );
}
```

#### ✅ Bash 에러 감지

```bash
# Ollama 실행 및 에러 감지
run_ollama() {
  local prompt="$1"
  local model="${2:-llama2}"
  local output_file="$3"

  # 에러 출력 캡처
  local error_output
  error_output=$("$OLLAMA_EXE" run "$model" "$prompt" 2>&1 > "$output_file")
  local exit_code=$?

  # 에러 체크
  if [ $exit_code -ne 0 ]; then
    # 리소스 에러 감지
    if echo "$error_output" | grep -iq "out of memory\|oom\|overloaded"; then
      echo "Resource error detected: $error_output" >&2
      return 2  # 리소스 에러 코드
    fi

    # 서버 연결 에러
    if echo "$error_output" | grep -iq "connection refused"; then
      echo "Server not running: $error_output" >&2
      return 3  # 서버 에러 코드
    fi

    # 기타 에러
    echo "Execution error: $error_output" >&2
    return 1
  fi

  return 0
}
```

### 2.3 메모리 사용량 모니터링 (선택적)

#### ✅ 시스템 메모리 체크

```bash
# 사용 가능한 메모리 확인
check_available_memory() {
  local required_gb=$1  # 필요한 메모리 (GB)

  # Linux 메모리 정보 파싱
  local available_kb=$(awk '/MemAvailable/ {print $2}' /proc/meminfo)
  local available_gb=$((available_kb / 1024 / 1024))

  if [ $available_gb -lt $required_gb ]; then
    echo "Warning: Low memory (${available_gb}GB available, ${required_gb}GB required)" >&2
    return 1
  fi

  return 0
}

# 모델 실행 전 메모리 체크
if ! check_available_memory 4; then
  echo "Insufficient memory for Ollama model" >&2
  exit 1
fi
```

### 2.4 동시 요청 제한

#### ✅ 병렬 실행 제한

```bash
# 동시 실행 제한 (최대 2개)
MAX_PARALLEL_REQUESTS=2

# 실행 중인 Ollama 프로세스 수 확인
check_ollama_processes() {
  local count=$(pgrep -f "ollama.*run" | wc -l)

  if [ $count -ge $MAX_PARALLEL_REQUESTS ]; then
    echo "Too many concurrent Ollama processes: $count" >&2
    return 1
  fi

  return 0
}

# 실행 전 체크
if ! check_ollama_processes; then
  echo "Waiting for other Ollama processes to complete..." >&2
  sleep 5
fi
```

---

## 3. 모델 관리 규칙

### 3.1 모델 설치 검증

#### ✅ 실행 전 모델 확인 (필수)

```bash
# 모델 존재 확인
check_model_exists() {
  local model="$1"

  # ollama list 출력 파싱
  if "$OLLAMA_EXE" list 2>/dev/null | grep -q "^$model"; then
    return 0
  else
    echo "Error: Model '$model' not found" >&2
    echo "Install with: ollama pull $model" >&2
    return 1
  fi
}

# 사용 전 검증
MODEL="llama2"
if ! check_model_exists "$MODEL"; then
  exit 1
fi
```

#### ❌ 모델 자동 다운로드 금지

```bash
# ❌ 자동 다운로드 금지 (사용자 명시 필요)
# ollama pull llama2  # 작업 스크립트에서 자동 실행 금지

# ✅ 모델 누락 시 에러와 함께 종료
if ! check_model_exists "$MODEL"; then
  echo "Model not found. Please run: ollama pull $MODEL" >&2
  exit 1
fi
```

### 3.2 모델 크기 제약

#### ✅ 모델 크기별 메모리 요구사항

| 모델 크기 | 필요 메모리 | 권장 GPU | 용도 |
|----------|-----------|---------|------|
| 7B 모델 | 8GB RAM | 4GB VRAM | 일반 작업 |
| 13B 모델 | 16GB RAM | 8GB VRAM | 복잡한 작업 |
| 34B 모델 | 32GB RAM | 24GB VRAM | 고급 분석 |
| 70B 모델 | 64GB RAM | 40GB VRAM | 전문가 수준 |

#### ✅ 모델 크기 확인

```bash
# 모델 정보 조회
get_model_size() {
  local model="$1"

  # ollama show 출력 파싱 (모델 크기 확인)
  local model_info=$("$OLLAMA_EXE" show "$model" 2>/dev/null)

  # 크기 추출 (예: 4.0 GB)
  local size=$(echo "$model_info" | grep -i "size" | awk '{print $2, $3}')

  echo "$size"
}

# 사용 예시
MODEL="llama2"
MODEL_SIZE=$(get_model_size "$MODEL")
echo "Model size: $MODEL_SIZE"
```

### 3.3 모델 로딩 타임아웃

#### ✅ 모델 로딩 시간 제한

```bash
# 모델 로딩 타임아웃 (기본 10초)
MODEL_LOAD_TIMEOUT=10

# 타임아웃을 포함한 실행
timeout $MODEL_LOAD_TIMEOUT "$OLLAMA_EXE" run "$MODEL" "$PROMPT" > "$OUTPUT_FILE"

if [ $? -eq 124 ]; then
  echo "Error: Model loading timed out after ${MODEL_LOAD_TIMEOUT}s" >&2
  exit 1
fi
```

---

## 4. 실행 모드 규칙

Ollama는 3가지 실행 모드를 지원합니다. 각 모드는 특정 상황에 적합합니다.

### 4.1 CLI 모드

#### ✅ 사용 시기

- 간단한 일회성 쿼리
- 원라인 프롬프트
- 서버 설정이 불가능한 환경

#### ✅ 올바른 사용법

```bash
# 비대화형 실행 (파이프 사용)
echo "$PROMPT" | "$OLLAMA_EXE" run llama2 > output.txt

# Here-document 사용
"$OLLAMA_EXE" run llama2 <<EOF > output.txt
$PROMPT
EOF

# 타임아웃 포함
timeout 300 "$OLLAMA_EXE" run llama2 "$PROMPT" > output.txt
```

#### ❌ 금지 사항

```bash
# ❌ 대화형 모드 금지 (NCO 워커에서 사용 불가)
ollama run llama2  # 입력 대기 상태가 됨

# ❌ 프롬프트 없이 실행 금지
ollama run llama2  # 무한 대기
```

### 4.2 API 모드 (권장)

#### ✅ 사용 시기

- **대부분의 NCO 작업** (권장)
- 반복적인 요청
- 높은 성능이 필요한 경우
- 스트리밍 응답이 필요한 경우

#### ✅ 올바른 사용법

```bash
# API 엔드포인트
API_URL="http://localhost:11434/api/generate"

# JSON 요청 (비스트리밍)
curl -s -X POST "$API_URL" \
  -H "Content-Type: application/json" \
  -d @- <<EOF
{
  "model": "llama2",
  "prompt": $(echo "$PROMPT" | jq -Rs '.'),
  "stream": false
}
EOF
```

#### ✅ 스트리밍 모드

```bash
# 스트리밍 응답 (실시간)
curl -s -X POST "$API_URL" \
  -H "Content-Type: application/json" \
  -d @- <<EOF
{
  "model": "llama2",
  "prompt": $(echo "$PROMPT" | jq -Rs '.'),
  "stream": true
}
EOF
```

#### ✅ 타임아웃 설정

```bash
# API 호출 타임아웃 (300초)
curl -s -X POST "$API_URL" \
  --max-time 300 \
  -H "Content-Type: application/json" \
  -d @- <<EOF
{
  "model": "llama2",
  "prompt": $(echo "$PROMPT" | jq -Rs '.')
}
EOF
```

#### ❌ 금지 사항

```bash
# ❌ 서버 실행 확인 없이 API 호출 금지
# 반드시 서버 상태 확인 필요

# ❌ 타임아웃 없는 API 호출 금지
curl -X POST "$API_URL" ...  # 무한 대기 가능
```

### 4.3 서버 모드

#### ✅ 사용 시기

- 여러 작업이 연속적으로 필요한 경우
- 최고 성능이 필요한 경우
- 모델 로딩 오버헤드를 제거하고 싶은 경우

#### ✅ 올바른 사용법

```bash
# 서버 시작 (백그라운드)
"$OLLAMA_EXE" serve &
SERVER_PID=$!

# 서버 시작 대기
sleep 2

# 서버 상태 확인
if ! curl -s http://localhost:11434/api/tags > /dev/null; then
  echo "Error: Ollama server failed to start" >&2
  kill $SERVER_PID 2>/dev/null
  exit 1
fi

# API 호출
curl -X POST http://localhost:11434/api/generate -d '{...}'

# 종료 시 서버 중지
trap "kill $SERVER_PID 2>/dev/null" EXIT
```

#### ❌ 금지 사항

```bash
# ❌ 서버 중복 실행 금지
# 실행 전 반드시 기존 서버 확인

# ❌ 서버 종료 없이 스크립트 종료 금지
# 반드시 trap으로 정리 필요
```

### 4.4 모드 선택 기준

| 상황 | 권장 모드 | 이유 |
|-----|---------|------|
| 일회성 쿼리 | CLI | 간단하고 빠름 |
| 반복 작업 | API | 모델 로딩 오버헤드 없음 |
| 고성능 필요 | 서버 | 최고 성능 |
| 스트리밍 필요 | API | 스트리밍 지원 |
| 서버 설정 불가 | CLI | 대체 수단 |

---

## 5. 보안 정책

### 5.1 localhost 격리 규칙

#### ✅ 네트워크 접근 제한

```bash
# ✅ localhost만 허용
OLLAMA_HOST="127.0.0.1:11434"

# ❌ 모든 네트워크 인터페이스 바인딩 금지
# OLLAMA_HOST="0.0.0.0:11434"  # 외부 노출 위험
```

#### ✅ 방화벽 규칙

```bash
# WSL에서 localhost 접근만 허용
# Windows 방화벽에서 11434 포트 차단 (외부 접근 금지)

# 확인 방법
netstat -an | grep 11434
# 출력: 127.0.0.1:11434 (올바름)
# 출력: 0.0.0.0:11434 (위험)
```

### 5.2 모델 소스 검증

#### ✅ 신뢰할 수 있는 모델만 사용

```bash
# 공식 Ollama 모델만 사용
TRUSTED_MODELS=(
  "llama2"
  "codellama:7b"
  "mistral"
  "neural-chat"
)

# 모델 검증
is_trusted_model() {
  local model="$1"

  for trusted in "${TRUSTED_MODELS[@]}"; do
    if [[ "$model" == "$trusted" ]]; then
      return 0
    fi
  done

  echo "Error: Untrusted model '$model'" >&2
  return 1
}

# 사용 전 검증
if ! is_trusted_model "$MODEL"; then
  exit 1
fi
```

#### ❌ 금지 사항

```bash
# ❌ 출처 불명의 모델 실행 금지
# ❌ 사용자 정의 모델 검증 없이 실행 금지
# ❌ 외부 URL에서 직접 모델 다운로드 금지
```

### 5.3 데이터 보안

#### ✅ 로컬 데이터 처리

```bash
# ✅ 모든 데이터가 로컬에서 처리됨
# ✅ 네트워크 전송 없음
# ✅ API 키 불필요
```

#### ✅ 민감 정보 처리

```bash
# 로그에 민감 정보 출력 금지
# 프롬프트에 민감 정보가 포함된 경우 로깅 비활성화

# ✅ 올바른 로깅
echo "Executing Ollama with model: $MODEL" >&2

# ❌ 잘못된 로깅
# echo "Prompt: $PROMPT" >&2  # 민감 정보 노출 가능
```

---

## 6. API 통합 규칙

### 6.1 HTTP 타임아웃 규칙

#### ✅ 기본 타임아웃 설정

```bash
# 기본 타임아웃: 300초 (5분)
DEFAULT_TIMEOUT=300

# curl 타임아웃 설정
curl --max-time $DEFAULT_TIMEOUT ...

# timeout 명령어 사용
timeout $DEFAULT_TIMEOUT curl ...
```

#### ✅ 모델별 타임아웃 조정

| 모델 크기 | 권장 타임아웃 |
|----------|-------------|
| 7B 모델 | 300초 (5분) |
| 13B 모델 | 600초 (10분) |
| 34B+ 모델 | 1200초 (20분) |

```bash
# 모델 크기에 따른 타임아웃 조정
get_timeout_for_model() {
  local model="$1"

  if [[ "$model" == *"34b"* ]] || [[ "$model" == *"70b"* ]]; then
    echo 1200
  elif [[ "$model" == *"13b"* ]]; then
    echo 600
  else
    echo 300
  fi
}

TIMEOUT=$(get_timeout_for_model "$MODEL")
curl --max-time $TIMEOUT ...
```

### 6.2 스트림 처리

#### ✅ 스트리밍 응답 파싱

```typescript
// TypeScript 스트리밍 처리
async function parseOllamaStream(response: Response): Promise<string> {
  const reader = response.body?.getReader();
  if (!reader) throw new Error('No response body');

  let fullText = '';
  const decoder = new TextDecoder();

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    const chunk = decoder.decode(value);
    const lines = chunk.split('\n').filter(l => l.trim());

    for (const line of lines) {
      try {
        const json = JSON.parse(line);
        if (json.response) {
          fullText += json.response;
          // 실시간 업데이트 콜백 호출
          onChunk?.(json.response);
        }
        if (json.done) return fullText;
      } catch (e) {
        // JSON 파싱 에러 무시 (부분 청크)
        continue;
      }
    }
  }

  return fullText;
}
```

#### ✅ Bash 스트리밍 처리

```bash
# 스트리밍 응답을 한 줄씩 처리
curl -s -X POST "$API_URL" \
  -d '{"model":"llama2","prompt":"test","stream":true}' | \
while IFS= read -r line; do
  # JSON 파싱
  response=$(echo "$line" | jq -r '.response // empty')

  if [ -n "$response" ]; then
    echo -n "$response"
  fi

  # 완료 확인
  done=$(echo "$line" | jq -r '.done // false')
  if [ "$done" = "true" ]; then
    break
  fi
done
```

### 6.3 에러 응답 파싱

#### ✅ API 에러 처리

```bash
# API 호출 및 에러 파싱
call_ollama_api() {
  local prompt="$1"
  local model="${2:-llama2}"

  # API 호출
  local response=$(curl -s -w "\n%{http_code}" -X POST "$API_URL" \
    -H "Content-Type: application/json" \
    -d @- <<EOF
{
  "model": "$model",
  "prompt": $(echo "$prompt" | jq -Rs '.')
}
EOF
  )

  # HTTP 상태 코드 추출
  local http_code=$(echo "$response" | tail -n1)
  local body=$(echo "$response" | head -n-1)

  # 에러 체크
  if [ "$http_code" != "200" ]; then
    echo "Error: HTTP $http_code" >&2
    echo "$body" | jq -r '.error // "Unknown error"' >&2
    return 1
  fi

  # 응답 파싱
  echo "$body" | jq -r '.response'
  return 0
}
```

#### ✅ TypeScript 에러 처리

```typescript
interface OllamaError {
  error: string;
  code?: string;
}

async function callOllamaAPI(
  prompt: string,
  model = 'llama2'
): Promise<{ success: boolean; data?: string; error?: string }> {
  try {
    const response = await axios.post<{ response: string }>(
      'http://localhost:11434/api/generate',
      { model, prompt, stream: false },
      { timeout: 300000 }
    );

    return { success: true, data: response.data.response };
  } catch (error: any) {
    // HTTP 에러 응답 파싱
    if (error.response?.data?.error) {
      return { success: false, error: error.response.data.error };
    }

    // Axios 에러 코드
    if (error.code === 'ECONNREFUSED') {
      return {
        success: false,
        error: 'Ollama server not running. Start with: ollama serve'
      };
    }

    if (error.code === 'ECONNABORTED') {
      return { success: false, error: 'Request timeout' };
    }

    return { success: false, error: error.message };
  }
}
```

### 6.4 Retry Logic (지수 백오프)

#### ✅ 재시도 전략

```typescript
async function callOllamaWithRetry(
  prompt: string,
  model = 'llama2',
  maxRetries = 3
): Promise<string> {
  let lastError: Error | undefined;

  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      const result = await callOllamaAPI(prompt, model);

      if (result.success) {
        return result.data!;
      }

      // 리소스 에러인 경우 재시도
      if (isResourceError(result.error)) {
        const backoffMs = Math.pow(2, attempt) * 1000; // 1s, 2s, 4s
        console.warn(`Resource error, retrying in ${backoffMs}ms...`);
        await sleep(backoffMs);
        continue;
      }

      // 서버 에러가 아닌 경우 즉시 실패
      throw new Error(result.error);
    } catch (error: any) {
      lastError = error;

      // 마지막 시도인 경우 에러 발생
      if (attempt === maxRetries - 1) {
        throw lastError;
      }

      // 지수 백오프
      const backoffMs = Math.pow(2, attempt) * 1000;
      await sleep(backoffMs);
    }
  }

  throw lastError || new Error('Max retries exceeded');
}

function isResourceError(error?: string): boolean {
  if (!error) return false;

  const resourcePatterns = [
    'out of memory',
    'overloaded',
    'model busy',
    'too many requests'
  ];

  return resourcePatterns.some(p => error.toLowerCase().includes(p));
}
```

---

## 7. 성능 규칙

### 7.1 병렬 요청 제한

#### ✅ 동시 요청 수 제한

```typescript
// 최대 동시 요청: 2개
const MAX_CONCURRENT_REQUESTS = 2;
let activeRequests = 0;

async function rateLimitedOllamaCall(prompt: string): Promise<string> {
  // 대기 큐
  while (activeRequests >= MAX_CONCURRENT_REQUESTS) {
    await sleep(1000); // 1초 대기
  }

  activeRequests++;

  try {
    const result = await callOllamaAPI(prompt);
    return result.data!;
  } finally {
    activeRequests--;
  }
}
```

### 7.2 배치 처리 규칙

#### ✅ 배치 프롬프트 처리

```typescript
async function processBatch(prompts: string[]): Promise<string[]> {
  const results: string[] = [];

  // 청크로 나누어 처리 (한 번에 2개씩)
  for (let i = 0; i < prompts.length; i += MAX_CONCURRENT_REQUESTS) {
    const chunk = prompts.slice(i, i + MAX_CONCURRENT_REQUESTS);

    // 병렬 실행
    const chunkResults = await Promise.all(
      chunk.map(p => callOllamaAPI(p))
    );

    results.push(...chunkResults.map(r => r.data || ''));
  }

  return results;
}
```

### 7.3 리소스 모니터링

#### ✅ 메모리 사용량 추적

```bash
# Ollama 프로세스 메모리 사용량 확인
monitor_ollama_memory() {
  local pid=$(pgrep -f "ollama.*serve")

  if [ -z "$pid" ]; then
    echo "Ollama server not running"
    return 1
  fi

  # 메모리 사용량 (MB)
  local mem_mb=$(ps -p "$pid" -o rss= | awk '{print $1/1024}')

  echo "Ollama memory usage: ${mem_mb}MB"

  # 임계값 체크 (8GB = 8192MB)
  if (( $(echo "$mem_mb > 8192" | bc -l) )); then
    echo "Warning: High memory usage" >&2
    return 2
  fi

  return 0
}
```

#### ✅ CPU 사용량 추적

```bash
# CPU 사용률 확인
monitor_ollama_cpu() {
  local pid=$(pgrep -f "ollama.*serve")

  if [ -z "$pid" ]; then
    echo "Ollama server not running"
    return 1
  fi

  # CPU 사용률 (%)
  local cpu_pct=$(ps -p "$pid" -o %cpu= | awk '{print $1}')

  echo "Ollama CPU usage: ${cpu_pct}%"

  return 0
}
```

### 7.4 Auto-scaling 고려사항

#### ✅ 부하 기반 조정

```typescript
// 동적 동시 요청 수 조정
class OllamaLoadBalancer {
  private maxConcurrent = 2;
  private activeRequests = 0;
  private errorRate = 0;

  async execute(prompt: string): Promise<string> {
    // 에러율이 높으면 동시 요청 수 감소
    if (this.errorRate > 0.3) {
      this.maxConcurrent = Math.max(1, this.maxConcurrent - 1);
    }

    // 대기
    while (this.activeRequests >= this.maxConcurrent) {
      await sleep(500);
    }

    this.activeRequests++;

    try {
      const result = await callOllamaAPI(prompt);

      // 성공 시 에러율 감소
      this.errorRate *= 0.9;

      return result.data!;
    } catch (error) {
      // 실패 시 에러율 증가
      this.errorRate = Math.min(1, this.errorRate + 0.1);
      throw error;
    } finally {
      this.activeRequests--;
    }
  }
}
```

---

## 8. 에러 처리 규칙

### 8.1 Connection Refused (서버 미실행)

#### ✅ 감지 및 처리

```typescript
function isServerNotRunning(error: any): boolean {
  return (
    error.code === 'ECONNREFUSED' ||
    error.message.includes('connection refused') ||
    error.message.includes('connect ECONNREFUSED')
  );
}

async function handleConnectionRefused(): Promise<void> {
  console.error('Ollama server not running');
  console.error('Start with: ollama serve');

  // Rate limit 적용 (10초)
  await rateLimitManager.setLimit('ollama', 10000);

  throw new Error('Ollama server not available');
}
```

#### ✅ 자동 서버 시작 (선택적)

```bash
# 서버 자동 시작 시도
auto_start_ollama_server() {
  # 서버 실행 중인지 확인
  if curl -s http://localhost:11434/api/tags > /dev/null 2>&1; then
    return 0
  fi

  echo "Starting Ollama server..." >&2

  # 백그라운드에서 서버 시작
  "$OLLAMA_EXE" serve > /tmp/ollama-server.log 2>&1 &
  local server_pid=$!

  # 서버 시작 대기 (최대 10초)
  for i in {1..10}; do
    sleep 1
    if curl -s http://localhost:11434/api/tags > /dev/null 2>&1; then
      echo "Ollama server started (PID: $server_pid)" >&2
      return 0
    fi
  done

  echo "Error: Failed to start Ollama server" >&2
  kill $server_pid 2>/dev/null
  return 1
}
```

### 8.2 Out of Memory 처리

#### ✅ 감지 및 복구

```typescript
function isOutOfMemory(error: any): boolean {
  const message = error.message?.toLowerCase() || '';

  return (
    message.includes('out of memory') ||
    message.includes('oom') ||
    message.includes('cuda out of memory') ||
    message.includes('memory allocation failed')
  );
}

async function handleOutOfMemory(model: string): Promise<void> {
  console.error(`Out of memory with model: ${model}`);

  // Rate limit 적용 (5초)
  await rateLimitManager.setLimit('ollama', 5000);

  // 더 작은 모델 제안
  const smallerModel = suggestSmallerModel(model);
  if (smallerModel) {
    console.warn(`Try using smaller model: ${smallerModel}`);
  }

  throw new Error('Ollama out of memory');
}

function suggestSmallerModel(model: string): string | null {
  const modelMap: Record<string, string> = {
    'llama2:13b': 'llama2:7b',
    'codellama:13b': 'codellama:7b',
    'mistral:7b': 'mistral:latest'
  };

  return modelMap[model] || null;
}
```

### 8.3 Model Not Found 복구

#### ✅ 감지 및 안내

```typescript
function isModelNotFound(error: any): boolean {
  const message = error.message?.toLowerCase() || '';

  return (
    message.includes('not found') ||
    message.includes('model not available') ||
    message.includes('no such model')
  );
}

async function handleModelNotFound(model: string): Promise<void> {
  console.error(`Model not found: ${model}`);
  console.error(`Install with: ollama pull ${model}`);

  // 사용 가능한 모델 목록 출력
  const availableModels = await listAvailableModels();
  console.error('Available models:', availableModels.join(', '));

  throw new Error(`Model '${model}' not found`);
}

async function listAvailableModels(): Promise<string[]> {
  try {
    const response = await axios.get('http://localhost:11434/api/tags');
    return response.data.models.map((m: any) => m.name);
  } catch {
    return [];
  }
}
```

### 8.4 Timeout 복구 전략

#### ✅ 타임아웃 처리

```typescript
function isTimeout(error: any): boolean {
  return (
    error.code === 'ECONNABORTED' ||
    error.code === 'ETIMEDOUT' ||
    error.message?.includes('timeout')
  );
}

async function handleTimeout(
  prompt: string,
  model: string
): Promise<string> {
  console.warn(`Request timeout for model: ${model}`);

  // 1. 타임아웃 증가하여 재시도
  try {
    const result = await callOllamaAPI(prompt, model, 600000); // 10분
    return result.data!;
  } catch (error) {
    // 2. 더 작은 모델로 폴백
    const smallerModel = suggestSmallerModel(model);

    if (smallerModel) {
      console.warn(`Fallback to smaller model: ${smallerModel}`);
      const result = await callOllamaAPI(prompt, smallerModel);
      return result.data!;
    }

    throw error;
  }
}
```

### 8.5 API 응답 에러 파싱

#### ✅ 에러 응답 구조

```typescript
interface OllamaErrorResponse {
  error: string;
  code?: string;
  details?: string;
}

function parseOllamaError(error: any): {
  type: 'memory' | 'model' | 'server' | 'timeout' | 'unknown';
  message: string;
  retryable: boolean;
} {
  // 서버 미실행
  if (isServerNotRunning(error)) {
    return {
      type: 'server',
      message: 'Ollama server not running',
      retryable: true
    };
  }

  // 메모리 부족
  if (isOutOfMemory(error)) {
    return {
      type: 'memory',
      message: 'Out of memory',
      retryable: true
    };
  }

  // 모델 없음
  if (isModelNotFound(error)) {
    return {
      type: 'model',
      message: 'Model not found',
      retryable: false
    };
  }

  // 타임아웃
  if (isTimeout(error)) {
    return {
      type: 'timeout',
      message: 'Request timeout',
      retryable: true
    };
  }

  // 알 수 없는 에러
  return {
    type: 'unknown',
    message: error.message || 'Unknown error',
    retryable: false
  };
}
```

---

## 9. 모니터링 규칙

### 9.1 Health Check 엔드포인트

#### ✅ 서버 상태 확인

```bash
# 서버 health check
check_ollama_health() {
  local api_url="http://localhost:11434/api/tags"

  # API 호출
  if curl -s --max-time 5 "$api_url" > /dev/null 2>&1; then
    echo "Ollama server: healthy"
    return 0
  else
    echo "Ollama server: unhealthy"
    return 1
  fi
}

# 주기적 health check
while true; do
  if ! check_ollama_health; then
    echo "Warning: Ollama server not responding" >&2
  fi
  sleep 60  # 1분마다
done
```

#### ✅ TypeScript Health Check

```typescript
async function checkOllamaHealth(): Promise<{
  healthy: boolean;
  models?: string[];
  error?: string;
}> {
  try {
    const response = await axios.get(
      'http://localhost:11434/api/tags',
      { timeout: 5000 }
    );

    return {
      healthy: true,
      models: response.data.models.map((m: any) => m.name)
    };
  } catch (error: any) {
    return {
      healthy: false,
      error: error.message
    };
  }
}
```

### 9.2 로그 모니터링

#### ✅ 로그 파일 위치

```bash
# Windows 로그 경로
OLLAMA_LOG_DIR="/mnt/c/Users/lovecat/AppData/Roaming/Ollama/logs"

# 로그 확인
tail -f "$OLLAMA_LOG_DIR/server.log"
```

#### ✅ 로그 파싱

```bash
# 에러 로그 추출
parse_ollama_errors() {
  local log_file="$OLLAMA_LOG_DIR/server.log"

  if [ ! -f "$log_file" ]; then
    echo "Log file not found: $log_file" >&2
    return 1
  fi

  # 최근 에러 메시지
  grep -i "error\|fatal\|panic" "$log_file" | tail -20
}
```

### 9.3 리소스 사용량 추적

#### ✅ 종합 모니터링

```typescript
interface OllamaMetrics {
  memory: {
    used: number;
    total: number;
    percentage: number;
  };
  cpu: {
    percentage: number;
  };
  requests: {
    active: number;
    total: number;
    errors: number;
  };
  uptime: number;
}

class OllamaMonitor {
  private metrics: OllamaMetrics = {
    memory: { used: 0, total: 0, percentage: 0 },
    cpu: { percentage: 0 },
    requests: { active: 0, total: 0, errors: 0 },
    uptime: 0
  };

  async collect(): Promise<OllamaMetrics> {
    // 메모리 사용량
    this.metrics.memory = await this.getMemoryUsage();

    // CPU 사용률
    this.metrics.cpu = await this.getCPUUsage();

    // 업타임
    this.metrics.uptime = await this.getUptime();

    return this.metrics;
  }

  private async getMemoryUsage() {
    // /proc/{pid}/status 파싱
    // 구현 생략
    return { used: 0, total: 0, percentage: 0 };
  }

  private async getCPUUsage() {
    // top 또는 ps 명령어 파싱
    // 구현 생략
    return { percentage: 0 };
  }

  private async getUptime() {
    // 프로세스 시작 시간 계산
    // 구현 생략
    return 0;
  }

  trackRequest() {
    this.metrics.requests.active++;
    this.metrics.requests.total++;
  }

  completeRequest(success: boolean) {
    this.metrics.requests.active--;
    if (!success) {
      this.metrics.requests.errors++;
    }
  }
}
```

### 9.4 성능 메트릭

#### ✅ 응답 시간 추적

```typescript
class OllamaPerformanceTracker {
  private responseTimes: number[] = [];

  async measureRequest(
    prompt: string,
    model: string
  ): Promise<{ response: string; duration: number }> {
    const startTime = Date.now();

    try {
      const result = await callOllamaAPI(prompt, model);
      const duration = Date.now() - startTime;

      this.responseTimes.push(duration);

      return { response: result.data!, duration };
    } catch (error) {
      const duration = Date.now() - startTime;
      this.responseTimes.push(duration);
      throw error;
    }
  }

  getStats() {
    if (this.responseTimes.length === 0) {
      return { avg: 0, min: 0, max: 0, p50: 0, p95: 0, p99: 0 };
    }

    const sorted = [...this.responseTimes].sort((a, b) => a - b);
    const count = sorted.length;

    return {
      avg: sorted.reduce((a, b) => a + b, 0) / count,
      min: sorted[0],
      max: sorted[count - 1],
      p50: sorted[Math.floor(count * 0.5)],
      p95: sorted[Math.floor(count * 0.95)],
      p99: sorted[Math.floor(count * 0.99)]
    };
  }
}
```

---

## 10. 체크리스트

### 10.1 Pre-execution System Checks

작업 시작 **전** 반드시 확인:

#### ✅ 시스템 환경 체크

```bash
#!/bin/bash
# pre-execution-check.sh

echo "=== Ollama Pre-execution Checks ===" >&2

# 1. Ollama 실행 파일 확인
OLLAMA_EXE="/mnt/c/Users/lovecat/AppData/Local/Programs/Ollama/ollama.exe"

if [ ! -f "$OLLAMA_EXE" ]; then
  echo "❌ Ollama executable not found" >&2
  exit 1
fi
echo "✅ Ollama executable found" >&2

# 2. 서버 상태 확인
if ! curl -s --max-time 5 http://localhost:11434/api/tags > /dev/null 2>&1; then
  echo "❌ Ollama server not running" >&2
  echo "   Start with: ollama serve" >&2
  exit 1
fi
echo "✅ Ollama server running" >&2

# 3. 모델 확인
MODEL="${1:-llama2}"
if ! "$OLLAMA_EXE" list 2>/dev/null | grep -q "^$MODEL"; then
  echo "❌ Model '$MODEL' not found" >&2
  echo "   Install with: ollama pull $MODEL" >&2
  exit 1
fi
echo "✅ Model '$MODEL' available" >&2

# 4. 메모리 확인
AVAILABLE_GB=$(awk '/MemAvailable/ {print int($2/1024/1024)}' /proc/meminfo)
if [ $AVAILABLE_GB -lt 4 ]; then
  echo "⚠️  Low memory: ${AVAILABLE_GB}GB available" >&2
else
  echo "✅ Memory sufficient: ${AVAILABLE_GB}GB available" >&2
fi

echo "=== All checks passed ===" >&2
exit 0
```

### 10.2 Model Availability Validation

#### ✅ 모델 사용 가능 여부 확인

```typescript
async function validateModelAvailability(
  model: string
): Promise<{ available: boolean; reason?: string }> {
  try {
    // 1. 서버 상태 확인
    const health = await checkOllamaHealth();
    if (!health.healthy) {
      return { available: false, reason: 'Server not running' };
    }

    // 2. 모델 목록 확인
    if (!health.models?.includes(model)) {
      return { available: false, reason: 'Model not installed' };
    }

    // 3. 모델 로드 테스트 (선택적)
    const testResult = await callOllamaAPI('test', model);
    if (!testResult.success) {
      return { available: false, reason: 'Model load failed' };
    }

    return { available: true };
  } catch (error: any) {
    return { available: false, reason: error.message };
  }
}
```

### 10.3 Memory Availability Check

#### ✅ 메모리 가용성 확인

```bash
# 모델별 메모리 요구사항 확인
check_memory_for_model() {
  local model="$1"
  local required_gb=4  # 기본값

  # 모델 크기별 요구사항
  case "$model" in
    *7b*|llama2|mistral)
      required_gb=8
      ;;
    *13b*)
      required_gb=16
      ;;
    *34b*)
      required_gb=32
      ;;
    *70b*)
      required_gb=64
      ;;
  esac

  # 사용 가능한 메모리 확인
  local available_gb=$(awk '/MemAvailable/ {print int($2/1024/1024)}' /proc/meminfo)

  if [ $available_gb -lt $required_gb ]; then
    echo "Error: Insufficient memory for model '$model'" >&2
    echo "  Required: ${required_gb}GB, Available: ${available_gb}GB" >&2
    return 1
  fi

  echo "✅ Memory sufficient for model '$model' (${available_gb}GB available)" >&2
  return 0
}
```

### 10.4 Server Connectivity Check

#### ✅ 서버 연결 확인

```typescript
async function validateServerConnectivity(): Promise<{
  connected: boolean;
  latency?: number;
  error?: string;
}> {
  const startTime = Date.now();

  try {
    const response = await axios.get(
      'http://localhost:11434/api/tags',
      { timeout: 5000 }
    );

    const latency = Date.now() - startTime;

    return { connected: true, latency };
  } catch (error: any) {
    return {
      connected: false,
      error: error.message
    };
  }
}
```

### 10.5 Complete Pre-flight Check

#### ✅ 종합 사전 체크

```typescript
interface PreflightCheckResult {
  passed: boolean;
  checks: {
    executable: boolean;
    server: boolean;
    model: boolean;
    memory: boolean;
    connectivity: boolean;
  };
  errors: string[];
}

async function runPreflightChecks(
  model: string
): Promise<PreflightCheckResult> {
  const result: PreflightCheckResult = {
    passed: true,
    checks: {
      executable: false,
      server: false,
      model: false,
      memory: false,
      connectivity: false
    },
    errors: []
  };

  // 1. Executable check
  try {
    const executableExists = await fs.access(OLLAMA_EXE);
    result.checks.executable = true;
  } catch {
    result.errors.push('Ollama executable not found');
    result.passed = false;
  }

  // 2. Server check
  const health = await checkOllamaHealth();
  result.checks.server = health.healthy;
  if (!health.healthy) {
    result.errors.push('Ollama server not running');
    result.passed = false;
  }

  // 3. Model check
  const modelCheck = await validateModelAvailability(model);
  result.checks.model = modelCheck.available;
  if (!modelCheck.available) {
    result.errors.push(`Model not available: ${modelCheck.reason}`);
    result.passed = false;
  }

  // 4. Memory check
  const memoryCheck = await checkMemoryAvailability(model);
  result.checks.memory = memoryCheck.sufficient;
  if (!memoryCheck.sufficient) {
    result.errors.push('Insufficient memory');
    result.passed = false;
  }

  // 5. Connectivity check
  const connCheck = await validateServerConnectivity();
  result.checks.connectivity = connCheck.connected;
  if (!connCheck.connected) {
    result.errors.push(`Server connectivity failed: ${connCheck.error}`);
    result.passed = false;
  }

  return result;
}
```

---

## 11. 통합 예시

### 11.1 NCO Worker Script (완전한 구현)

```bash
#!/bin/bash
# ollama-worker.sh - NCO Ollama Worker
set -e

# 설정
OLLAMA_EXE="/mnt/c/Users/lovecat/AppData/Local/Programs/Ollama/ollama.exe"
API_URL="http://localhost:11434/api/generate"
DEFAULT_MODEL="llama2"
DEFAULT_TIMEOUT=300

# 매개변수
PROMPT="$1"
WORKSPACE_DIR="${2:-.}"
MODEL="${3:-$DEFAULT_MODEL}"
OUTPUT_FILE="${4:-/tmp/ollama-output.txt}"

# 로깅
log() {
  echo "[$(date +'%Y-%m-%d %H:%M:%S')] $*" >&2
}

error() {
  log "ERROR: $*"
  exit 1
}

# 1. Pre-flight checks
preflight_checks() {
  log "Running pre-flight checks..."

  # Executable check
  if [ ! -f "$OLLAMA_EXE" ]; then
    error "Ollama executable not found at $OLLAMA_EXE"
  fi

  # Server check
  if ! curl -s --max-time 5 "$API_URL" > /dev/null 2>&1; then
    log "Warning: Ollama server not running, attempting to start..."
    "$OLLAMA_EXE" serve > /tmp/ollama-server.log 2>&1 &
    sleep 3

    if ! curl -s --max-time 5 "$API_URL" > /dev/null 2>&1; then
      error "Failed to start Ollama server"
    fi
  fi

  # Model check
  if ! "$OLLAMA_EXE" list 2>/dev/null | grep -q "^$MODEL"; then
    error "Model '$MODEL' not found. Install with: ollama pull $MODEL"
  fi

  # Memory check
  local available_gb=$(awk '/MemAvailable/ {print int($2/1024/1024)}' /proc/meminfo)
  if [ $available_gb -lt 4 ]; then
    log "Warning: Low memory (${available_gb}GB available)"
  fi

  log "✅ All pre-flight checks passed"
}

# 2. Execute via API
execute_ollama() {
  log "Executing Ollama with model: $MODEL"

  local json_prompt=$(printf '%s' "$PROMPT" | jq -Rs '.')

  # API 호출
  local response=$(curl -s --max-time $DEFAULT_TIMEOUT \
    -w "\n%{http_code}" \
    -X POST "$API_URL" \
    -H "Content-Type: application/json" \
    -d @- <<EOF
{
  "model": "$MODEL",
  "prompt": $json_prompt,
  "stream": false
}
EOF
  )

  # HTTP 상태 코드 추출
  local http_code=$(echo "$response" | tail -n1)
  local body=$(echo "$response" | head -n-1)

  # 에러 체크
  if [ "$http_code" != "200" ]; then
    local error_msg=$(echo "$body" | jq -r '.error // "Unknown error"')

    # 리소스 에러 감지
    if echo "$error_msg" | grep -iq "out of memory\|overloaded"; then
      log "Resource error detected: $error_msg"
      # Rate limit 알림 (NCO에서 처리)
      echo "RATE_LIMIT:5000" >&2
    fi

    error "API error (HTTP $http_code): $error_msg"
  fi

  # 응답 파싱
  echo "$body" | jq -r '.response' > "$OUTPUT_FILE"

  log "✅ Execution completed successfully"
}

# 메인 실행
main() {
  preflight_checks
  execute_ollama
}

main "$@"
```

### 11.2 TypeScript NCO Integration (완전한 구현)

```typescript
// ollama-nco-client.ts
import axios from 'axios';
import { rateLimitManager } from './rate-limit-manager';

interface OllamaConfig {
  apiUrl: string;
  defaultModel: string;
  defaultTimeout: number;
  maxRetries: number;
}

export class OllamaNCOClient {
  private config: OllamaConfig = {
    apiUrl: 'http://localhost:11434/api/generate',
    defaultModel: 'llama2',
    defaultTimeout: 300000,
    maxRetries: 3
  };

  async execute(
    prompt: string,
    model?: string,
    options?: {
      timeout?: number;
      stream?: boolean;
    }
  ): Promise<string> {
    // 1. Rate limit 체크
    if (!rateLimitManager.isAvailable('ollama')) {
      const info = rateLimitManager.getInfo('ollama');
      throw new Error(
        `Ollama is rate limited: ${info.reason} (retry in ${info.retryAfterFormatted})`
      );
    }

    // 2. Pre-flight checks
    await this.preflightChecks(model || this.config.defaultModel);

    // 3. Execute with retry
    return await this.executeWithRetry(
      prompt,
      model || this.config.defaultModel,
      options
    );
  }

  private async preflightChecks(model: string): Promise<void> {
    // Server health check
    const health = await this.checkHealth();
    if (!health.healthy) {
      throw new Error('Ollama server not healthy');
    }

    // Model availability
    const modelAvailable = health.models?.includes(model);
    if (!modelAvailable) {
      throw new Error(`Model '${model}' not found`);
    }
  }

  private async executeWithRetry(
    prompt: string,
    model: string,
    options?: { timeout?: number; stream?: boolean }
  ): Promise<string> {
    let lastError: Error | undefined;

    for (let attempt = 0; attempt < this.config.maxRetries; attempt++) {
      try {
        const response = await axios.post(
          this.config.apiUrl,
          {
            model,
            prompt,
            stream: options?.stream || false
          },
          {
            timeout: options?.timeout || this.config.defaultTimeout
          }
        );

        return response.data.response;
      } catch (error: any) {
        lastError = error;

        // Parse error
        const errorType = this.parseError(error);

        // 재시도 가능한 에러인 경우
        if (errorType.retryable && attempt < this.config.maxRetries - 1) {
          const backoffMs = Math.pow(2, attempt) * 1000;
          console.warn(
            `Ollama error (${errorType.type}), retrying in ${backoffMs}ms...`
          );
          await this.sleep(backoffMs);
          continue;
        }

        // Rate limit 설정
        if (errorType.type === 'memory' || errorType.type === 'server') {
          await rateLimitManager.setLimit('ollama', 5000);
        }

        throw lastError;
      }
    }

    throw lastError || new Error('Max retries exceeded');
  }

  private parseError(error: any): {
    type: 'memory' | 'model' | 'server' | 'timeout' | 'unknown';
    message: string;
    retryable: boolean;
  } {
    const message = error.message?.toLowerCase() || '';

    // Server not running
    if (error.code === 'ECONNREFUSED') {
      return {
        type: 'server',
        message: 'Server not running',
        retryable: true
      };
    }

    // Out of memory
    if (message.includes('out of memory') || message.includes('oom')) {
      return {
        type: 'memory',
        message: 'Out of memory',
        retryable: true
      };
    }

    // Model not found
    if (message.includes('not found')) {
      return {
        type: 'model',
        message: 'Model not found',
        retryable: false
      };
    }

    // Timeout
    if (error.code === 'ECONNABORTED' || message.includes('timeout')) {
      return {
        type: 'timeout',
        message: 'Request timeout',
        retryable: true
      };
    }

    return {
      type: 'unknown',
      message: error.message,
      retryable: false
    };
  }

  private async checkHealth(): Promise<{
    healthy: boolean;
    models?: string[];
  }> {
    try {
      const response = await axios.get(
        'http://localhost:11434/api/tags',
        { timeout: 5000 }
      );

      return {
        healthy: true,
        models: response.data.models.map((m: any) => m.name)
      };
    } catch {
      return { healthy: false };
    }
  }

  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

// Export singleton
export const ollamaClient = new OllamaNCOClient();
```

---

## 🔗 관련 문서

- **Ollama CLI Reference**: `.nco-workspace/docs/cli-ai/OLLAMA-CLI-REFERENCE.md`
- **Ollama NCO Integration**: `.nco-workspace/docs/cli-ai/OLLAMA-NCO-INTEGRATION.md`
- **Ollama Rate Limit**: `.nco-workspace/docs/cli-ai/OLLAMA-RATE-LIMIT.md`
- **AI Rate Limit Policies**: `.nco-workspace/docs/cli-ai/AI-RATE-LIMIT-POLICIES.md`
- **Rate Limit Check Rules**: `.nco-rules/cli-ai/RATE-LIMIT-CHECK-RULES.md`
- **Ollama Config**: `.nco-workspace/config/cli-ai/ollama-config.json`
- **Ollama Official Docs**: https://github.com/ollama/ollama
- **Ollama API Docs**: https://github.com/ollama/ollama/blob/main/docs/api.md

---

## ⚠️ 중요 알림

### 작업 시작 전 필수 확인

- [ ] 이 규칙 문서를 읽었습니까?
- [ ] Ollama CLI Reference를 확인했습니까?
- [ ] Ollama NCO Integration 가이드를 읽었습니까?
- [ ] Rate Limit 정책을 이해했습니까?
- [ ] Pre-flight checks를 실행했습니까?

### 핵심 규칙 요약

1. **Windows 경로 사용**: `/mnt/c/Users/lovecat/AppData/Local/Programs/Ollama/ollama.exe`
2. **API 모드 권장**: 대부분의 작업에서 API 모드 사용
3. **리소스 제한 관리**: 메모리, CPU 사용량 모니터링
4. **모델 검증**: 실행 전 모델 존재 확인
5. **에러 처리**: 재시도 로직 및 rate limit 적용
6. **보안**: localhost 격리, 신뢰할 수 있는 모델만 사용

---

**작성일**: 2025-01-13
**버전**: 1.0.0
**유지보수자**: NCO Team

---

## 🚨 협업 세션 완료 규칙 (MANDATORY)

> **규칙 문서**: `.nco-rules/MANDATORY-COLLABORATION-SESSION-RULES.md`

### 필수 요구사항

1. **협업 세션 생성 시**: 반드시 고유 session_id 기록
2. **작업 완료 시**: 반드시 세션 완료 처리

```bash
# ✅ REQUIRED - 작업 완료 시
POST /api/collaboration/sessions/{session_id}/complete
```

### 절대 금지

- ❌ 세션을 `active` 상태로 방치 금지
- ❌ 완료 처리 없이 세션 종료 금지
- ❌ 이전 세션 완료 전 새 세션 생성 금지

**⚠️ 위반 시 규칙 위반으로 기록됨**
