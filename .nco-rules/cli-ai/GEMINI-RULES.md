# Gemini API 작업 규칙

> **CLI**: N/A (API 직접 사용)
> **Provider ID**: `gemini`
> **타입**: Google Gemini API (REST API)
> **실행 환경**: HTTPS 기반 (네트워크)
> **작성일**: 2025-01-16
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

이 문서는 Google Gemini API를 NCO (Neural CLI Orchestrator) 환경에서 사용할 때 준수해야 하는 규칙을 정의합니다. Gemini는 CLI가 아닌 **순수 REST API 기반**으로 동작하므로, HTTP 통신 규칙과 **네트워크 기반 rate limit 관리**가 핵심입니다.

---

## 🚨 필수 사전 확인 문서

작업 시작 전 **반드시** 다음 문서를 읽어야 합니다:

1. **Gemini API Integration**: `.nco-workspace/docs/cli-ai/GEMINI-API-INTEGRATION.md`
2. **Gemini Rate Limit Policy**: `.nco-workspace/docs/cli-ai/GEMINI-RATE-LIMIT.md`
3. **Gemini Config**: `.nco-workspace/config/cli-ai/gemini-config.json`
4. **AI Rate Limit Policies**: `.nco-workspace/docs/cli-ai/AI-RATE-LIMIT-POLICIES.md`
5. **Rate Limit Check Rules**: `.nco-rules/cli-ai/RATE-LIMIT-CHECK-RULES.md`
6. **Subagent Trigger Rules**: `.nco-rules/cli-ai/NCO-SUBAGENT-TRIGGER-RULES.md` (Auto-trigger)

**⚠️ 문서 확인 없이 작업 시작 금지 - 위반 시 작업 실패**
**⚠️ Rate Limit 체크 없이 작업 시작 금지 - 위반 시 작업 실패**
**⚠️ Subagent 키워드 감지 시 스킬 자동 로드 필수**

---

## Kanban Usage Rules - MANDATORY

**Full rules:** `.nco-rules/KANBAN-BOARD-RULES.md`

### Required Fields (작업 생성 시 필수)
| Field | Example | Note |
|-------|---------|------|
| `title` | `FEAT-1: 기능 추가` | PREFIX-NUMBER 형식 |
| `workspace` | `NCO-Dashboard` | `default` ❌ 금지 |
| `assignedTo` | `gemini` | AI 필수 지정 |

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

## 1. API 통신 규칙

### 1.1 HTTPS Only (필수)

#### ✅ 올바른 API 엔드포인트

```bash
# 기본 URL
BASE_URL="https://generativelanguage.googleapis.com/v1beta"

# 모델 엔드포인트
ENDPOINT="https://generativelanguage.googleapis.com/v1beta/models/gemini-pro:generateContent"
STREAM_ENDPOINT="https://generativelanguage.googleapis.com/v1beta/models/gemini-pro:streamGenerateContent"
```

#### ❌ 금지 사항

```bash
# ❌ HTTP 사용 금지 (반드시 HTTPS)
http://generativelanguage.googleapis.com/...  # 작동하지 않음

# ❌ 잘못된 API 버전
https://generativelanguage.googleapis.com/v1/...  # v1beta 사용 필수

# ❌ 엔드포인트 오타
https://generativelanguage.googleapis.com/v1beta/model/...  # models (복수형)
```

### 1.2 인증 헤더 규칙

#### ✅ 권장 방법: x-goog-api-key 헤더

```bash
# 헤더 방식 (권장)
curl -s "https://generativelanguage.googleapis.com/v1beta/models/gemini-pro:generateContent" \
  -H "x-goog-api-key: $GEMINI_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"contents":[{"parts":[{"text":"prompt"}]}]}'
```

#### ✅ 대체 방법: Query Parameter

```bash
# Query Parameter 방식 (대체)
curl -s "https://generativelanguage.googleapis.com/v1beta/models/gemini-pro:generateContent?key=$GEMINI_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"contents":[{"parts":[{"text":"prompt"}]}]}'
```

#### ❌ 금지 사항

```bash
# ❌ 인증 없이 호출 금지
curl -s "$ENDPOINT" -d '...'  # 401 Unauthorized

# ❌ 잘못된 헤더 이름
-H "Authorization: $GEMINI_API_KEY"  # 작동하지 않음
-H "api-key: $GEMINI_API_KEY"  # 작동하지 않음
```

### 1.3 타임아웃 설정

#### ✅ 기본 타임아웃 (60초)

```bash
# cURL 타임아웃
DEFAULT_TIMEOUT=60

curl -s --max-time $DEFAULT_TIMEOUT "$ENDPOINT" \
  -H "x-goog-api-key: $GEMINI_API_KEY" \
  -H "Content-Type: application/json" \
  -d '...'
```

#### ✅ TypeScript 타임아웃

```typescript
// Axios 타임아웃 설정
const response = await axios.post(
  ENDPOINT,
  requestBody,
  {
    headers: {
      'x-goog-api-key': process.env.GEMINI_API_KEY,
      'Content-Type': 'application/json'
    },
    timeout: 60000  // 60초
  }
);
```

---

## 2. Rate Limit 정책 (네트워크 기반)

Gemini API는 **HTTP 응답 기반** rate limit을 사용합니다. 로컬 실행이 아니므로 모든 제한은 Google API 서버에서 관리됩니다.

### 2.1 Rate Limit 유형

| 에러 타입 | 감지 방법 | 쿨다운 시간 | 근거 |
|----------|---------|-----------|------|
| **HTTP 429** | HTTP 상태 코드 | Retry-After 또는 60초 | Rate limit 초과 |
| **quota_exceeded** | 에러 메시지 | 10시간 | 일일 할당량 초과 |
| **resource_exhausted** | 에러 메시지 | 60초 | 리소스 부족 |
| **일일 할당량 초과** | HTTP 403 | 24시간 | Daily quota reset |
| **분당 요청 제한** | HTTP 429 | 60초 | RPM (Requests Per Minute) |

### 2.2 HTTP 429 응답 처리

#### ✅ Retry-After 헤더 사용

```typescript
// HTTP 429 감지 및 Retry-After 헤더 파싱
if (response.status === 429) {
  const retryAfter = response.headers.get('Retry-After');
  const cooldownMs = retryAfter
    ? parseInt(retryAfter) * 1000  // 헤더 값 사용
    : 60000;  // 기본 60초

  rateLimitManager.setLimit('gemini', cooldownMs);
  throw new Error(`Rate limited. Retry after ${cooldownMs}ms`);
}
```

#### ✅ Bash에서 Retry-After 처리

```bash
# HTTP 응답 코드 및 헤더 파싱
response=$(curl -s -w "\n%{http_code}\n%{header_json}" "$ENDPOINT" ...)
http_code=$(echo "$response" | sed -n '2p')
headers=$(echo "$response" | sed -n '3p')
body=$(echo "$response" | head -n1)

if [ "$http_code" == "429" ]; then
  retry_after=$(echo "$headers" | jq -r '.["retry-after"] // "60"')
  echo "RATE_LIMIT:$((retry_after * 1000))" >&2
  exit 1
fi
```

### 2.3 Quota 에러 감지

#### ✅ quota_exceeded 처리

```typescript
// 일일 할당량 초과 체크
const errorMessage = error.response?.data?.error?.message || '';

if (errorMessage.includes('quota_exceeded') ||
    errorMessage.includes('QUOTA_EXCEEDED')) {
  // 10시간 쿨다운 (일일 할당량 리셋 대기)
  const cooldownMs = 10 * 60 * 60 * 1000;  // 10시간
  await rateLimitManager.setLimit('gemini', cooldownMs);
  throw new Error('Daily quota exceeded. Reset in 10 hours');
}
```

#### ✅ resource_exhausted 처리

```typescript
// 리소스 부족 체크
if (errorMessage.includes('resource_exhausted') ||
    errorMessage.includes('RESOURCE_EXHAUSTED')) {
  // 60초 쿨다운
  const cooldownMs = 60000;
  await rateLimitManager.setLimit('gemini', cooldownMs);
  throw new Error('Resource exhausted. Retry after 60 seconds');
}
```

### 2.4 에러 메시지 파싱

#### ✅ Rate Limit 감지 패턴

```typescript
const RATE_LIMIT_PATTERNS = [
  'quota_exceeded',
  'QUOTA_EXCEEDED',
  'resource_exhausted',
  'RESOURCE_EXHAUSTED',
  'rate limit',
  'rate_limit',
  '429',
  'too many requests',
  'exceeded your limit',
  'limit reached'
];

function isRateLimitError(errorMessage: string): boolean {
  const lowerMessage = errorMessage.toLowerCase();
  return RATE_LIMIT_PATTERNS.some(pattern =>
    lowerMessage.includes(pattern.toLowerCase())
  );
}
```

---

## 3. 보안 정책

### 3.1 API 키 관리

#### ✅ 환경 변수 사용 (권장)

```bash
# .env 파일
GEMINI_API_KEY="your-api-key-here"

# 시스템 환경 변수
export GEMINI_API_KEY="your-api-key-here"

# .gitignore에 추가
echo ".env" >> .gitignore
```

#### ❌ 금지 사항

```typescript
// ❌ 코드에 하드코딩 금지
const API_KEY = 'AIzaSy...';  // 절대 금지!

// ❌ 버전 관리에 포함 금지
git add .env  // 절대 금지!

// ❌ 로그에 API 키 출력 금지
console.log(`API Key: ${process.env.GEMINI_API_KEY}`);  // 금지
```

### 3.2 API 키 검증

#### ✅ 작업 전 API 키 확인

```typescript
// API 키 존재 확인
function validateAPIKey(): void {
  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    throw new Error('GEMINI_API_KEY environment variable not set');
  }

  if (apiKey.length < 30) {
    throw new Error('GEMINI_API_KEY appears to be invalid (too short)');
  }

  if (!apiKey.startsWith('AIza')) {
    console.warn('Warning: GEMINI_API_KEY does not start with AIza');
  }
}
```

#### ✅ Bash API 키 검증

```bash
# API 키 검증 함수
validate_api_key() {
  if [ -z "$GEMINI_API_KEY" ]; then
    echo "Error: GEMINI_API_KEY not set" >&2
    return 1
  fi

  if [ ${#GEMINI_API_KEY} -lt 30 ]; then
    echo "Error: GEMINI_API_KEY appears invalid" >&2
    return 1
  fi

  return 0
}

# 사용 전 검증
validate_api_key || exit 1
```

### 3.3 Secret 관리

#### ✅ 보안 저장소 사용 (프로덕션)

```bash
# AWS Secrets Manager (예시)
aws secretsmanager get-secret-value \
  --secret-id gemini-api-key \
  --query SecretString \
  --output text

# Google Secret Manager (예시)
gcloud secrets versions access latest \
  --secret="gemini-api-key"

# Kubernetes Secrets (예시)
kubectl get secret gemini-api-key -o jsonpath='{.data.key}' | base64 -d
```

---

## 4. 인증 규칙

### 4.1 x-goog-api-key 헤더 (권장)

#### ✅ 올바른 헤더 전송

```typescript
// TypeScript/Node.js
const response = await fetch(ENDPOINT, {
  method: 'POST',
  headers: {
    'x-goog-api-key': process.env.GEMINI_API_KEY,
    'Content-Type': 'application/json'
  },
  body: JSON.stringify(requestBody)
});
```

#### ✅ Bash cURL

```bash
# cURL 헤더 방식
curl -s "$ENDPOINT" \
  -H "x-goog-api-key: $GEMINI_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"contents":[{"parts":[{"text":"prompt"}]}]}'
```

### 4.2 Query Parameter (대체)

#### ✅ URL 파라미터 방식

```bash
# Query Parameter 방식
curl -s "${ENDPOINT}?key=${GEMINI_API_KEY}" \
  -H "Content-Type: application/json" \
  -d '{"contents":[{"parts":[{"text":"prompt"}]}]}'
```

#### ⚠️ 주의사항

```bash
# URL 인코딩 주의
# API 키에 특수문자가 있을 경우 URL 인코딩 필요
encoded_key=$(echo -n "$GEMINI_API_KEY" | jq -sRr @uri)
curl -s "${ENDPOINT}?key=${encoded_key}" ...
```

### 4.3 인증 실패 처리

#### ✅ HTTP 401 감지

```typescript
// 401 Unauthorized 처리
if (response.status === 401) {
  console.error('Invalid API key or authentication failed');

  // API 키 재검증
  if (!process.env.GEMINI_API_KEY) {
    throw new Error('GEMINI_API_KEY not set');
  }

  throw new Error('Authentication failed. Check API key validity');
}
```

---

## 5. 모델 선택 규칙

### 5.1 사용 가능한 모델

| 모델 | 특성 | 권장 용도 | Context Window |
|------|------|---------|---------------|
| `gemini-pro` | 범용 모델 | 일반 텍스트 작업 | 32K tokens |
| `gemini-1.5-pro` | 향상된 성능 | 복잡한 분석, 코드 생성 | 1M tokens |
| `gemini-1.5-flash` | 빠른 응답 | 간단한 작업 | 1M tokens |
| `gemini-2.0-flash` | 최신 모델 | 최신 기능 | 1M tokens |
| `gemini-pro-vision` | 멀티모달 | 이미지 분석 | 32K tokens |

### 5.2 모델 선택 기준

#### ✅ 작업별 모델 선택

```typescript
function selectModel(taskType: string): string {
  const modelMap: Record<string, string> = {
    'simple': 'gemini-1.5-flash',      // 간단한 작업
    'general': 'gemini-pro',           // 일반 작업
    'complex': 'gemini-1.5-pro',       // 복잡한 분석
    'vision': 'gemini-pro-vision',     // 이미지 분석
    'latest': 'gemini-2.0-flash'       // 최신 기능
  };

  return modelMap[taskType] || 'gemini-pro';
}
```

### 5.3 모델 Fallback 전략

#### ✅ 에러 시 모델 변경

```typescript
async function callGeminiWithFallback(
  prompt: string,
  preferredModel = 'gemini-1.5-pro'
): Promise<string> {
  const fallbackChain = [
    preferredModel,
    'gemini-pro',
    'gemini-1.5-flash'
  ];

  let lastError: Error | undefined;

  for (const model of fallbackChain) {
    try {
      const result = await callGeminiAPI(prompt, model);
      console.log(`Success with model: ${model}`);
      return result;
    } catch (error: any) {
      lastError = error;
      console.warn(`Failed with ${model}, trying next model...`);

      // Rate limit이면 즉시 실패 (다른 모델도 동일한 제한)
      if (isRateLimitError(error.message)) {
        throw error;
      }
    }
  }

  throw lastError || new Error('All models failed');
}
```

---

## 6. 요청/응답 규칙

### 6.1 JSON 요청 형식

#### ✅ 기본 요청 구조

```json
{
  "contents": [
    {
      "role": "user",
      "parts": [
        {
          "text": "Your prompt here"
        }
      ]
    }
  ],
  "generationConfig": {
    "temperature": 0.7,
    "topK": 40,
    "topP": 0.95,
    "maxOutputTokens": 2048
  }
}
```

#### ✅ TypeScript 요청 생성

```typescript
interface GeminiRequest {
  contents: Array<{
    role?: string;
    parts: Array<{
      text: string;
    }>;
  }>;
  generationConfig?: {
    temperature?: number;
    topK?: number;
    topP?: number;
    maxOutputTokens?: number;
  };
}

function createRequest(prompt: string): GeminiRequest {
  return {
    contents: [
      {
        role: 'user',
        parts: [{ text: prompt }]
      }
    ],
    generationConfig: {
      temperature: 0.7,
      maxOutputTokens: 2048
    }
  };
}
```

### 6.2 응답 파싱 규칙

#### ✅ 성공 응답 파싱

```typescript
interface GeminiResponse {
  candidates: Array<{
    content: {
      parts: Array<{
        text: string;
      }>;
      role: string;
    };
    finishReason: string;
  }>;
  usageMetadata: {
    promptTokenCount: number;
    candidatesTokenCount: number;
    totalTokenCount: number;
  };
}

function parseResponse(data: GeminiResponse): {
  text: string;
  usage: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  };
} {
  // 응답 텍스트 추출
  const text = data.candidates[0]?.content.parts[0]?.text;

  if (!text) {
    throw new Error('No text in Gemini response');
  }

  // 사용량 정보 추출
  const usage = {
    promptTokens: data.usageMetadata.promptTokenCount,
    completionTokens: data.usageMetadata.candidatesTokenCount,
    totalTokens: data.usageMetadata.totalTokenCount
  };

  return { text, usage };
}
```

### 6.3 에러 응답 파싱

#### ✅ 에러 구조

```typescript
interface GeminiError {
  error: {
    code: number;
    message: string;
    status: string;
    errors?: Array<{
      message: string;
      domain: string;
      reason: string;
    }>;
  };
}

function parseError(errorData: GeminiError): {
  code: number;
  message: string;
  reason?: string;
} {
  const { code, message, errors } = errorData.error;
  const reason = errors?.[0]?.reason;

  return { code, message, reason };
}
```

### 6.4 스트리밍 응답 처리

#### ✅ SSE 스트리밍 파싱

```typescript
async function parseStreamingResponse(
  response: Response,
  onChunk: (text: string) => void
): Promise<string> {
  const reader = response.body?.getReader();
  if (!reader) throw new Error('No response body');

  let fullText = '';
  const decoder = new TextDecoder();

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    const chunk = decoder.decode(value);
    const lines = chunk.split('\n').filter(l => l.trim().startsWith('data:'));

    for (const line of lines) {
      const jsonStr = line.replace(/^data:\s*/, '');

      try {
        const json = JSON.parse(jsonStr);
        const text = json.candidates?.[0]?.content?.parts?.[0]?.text;

        if (text) {
          fullText += text;
          onChunk(text);
        }
      } catch (e) {
        // JSON 파싱 에러 무시 (부분 청크)
        continue;
      }
    }
  }

  return fullText;
}
```

---

## 7. 에러 처리 규칙

### 7.1 HTTP 상태 코드별 처리

#### ✅ 429 (Rate Limit Exceeded)

```typescript
if (response.status === 429) {
  const retryAfter = response.headers.get('Retry-After') || '60';
  const cooldownMs = parseInt(retryAfter) * 1000;

  await rateLimitManager.setLimit('gemini', cooldownMs);
  throw new Error(`Rate limit exceeded. Retry after ${cooldownMs}ms`);
}
```

#### ✅ 400 (Bad Request / Invalid Input)

```typescript
if (response.status === 400) {
  const errorData = await response.json();
  const message = errorData.error?.message || 'Invalid request';

  console.error('Bad request:', message);
  throw new Error(`Invalid input: ${message}`);
}
```

#### ✅ 401 (Invalid API Key)

```typescript
if (response.status === 401) {
  console.error('Authentication failed. Check GEMINI_API_KEY');
  throw new Error('Invalid API key');
}
```

#### ✅ 403 (Quota Exceeded)

```typescript
if (response.status === 403) {
  const errorData = await response.json();
  const message = errorData.error?.message || '';

  if (message.includes('quota')) {
    // 일일 할당량 초과 - 24시간 쿨다운
    await rateLimitManager.setLimit('gemini', 24 * 60 * 60 * 1000);
    throw new Error('Daily quota exceeded. Reset in 24 hours');
  }

  throw new Error(`Forbidden: ${message}`);
}
```

#### ✅ 500 (Server Error)

```typescript
if (response.status >= 500) {
  console.error('Gemini API server error');

  // 서버 에러는 일시적일 수 있으므로 재시도 가능
  const retryable = true;

  throw new Error('Server error (retryable)');
}
```

### 7.2 네트워크 타임아웃 처리

#### ✅ 타임아웃 감지 및 재시도

```typescript
async function callWithTimeout(
  prompt: string,
  timeoutMs = 60000
): Promise<string> {
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

    const response = await fetch(ENDPOINT, {
      method: 'POST',
      headers: {
        'x-goog-api-key': process.env.GEMINI_API_KEY!,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(createRequest(prompt)),
      signal: controller.signal
    });

    clearTimeout(timeoutId);

    return await parseResponse(await response.json());
  } catch (error: any) {
    if (error.name === 'AbortError') {
      console.warn('Request timeout, retrying with longer timeout...');

      // 타임아웃 2배로 증가하여 재시도
      return await callWithTimeout(prompt, timeoutMs * 2);
    }

    throw error;
  }
}
```

### 7.3 JSON 파싱 에러 처리

#### ✅ 안전한 JSON 파싱

```typescript
function safeParseJSON<T>(text: string): T | null {
  try {
    return JSON.parse(text) as T;
  } catch (error) {
    console.error('JSON parse error:', error);
    console.error('Raw text:', text.substring(0, 200));
    return null;
  }
}

// 사용 예시
const data = safeParseJSON<GeminiResponse>(responseText);
if (!data) {
  throw new Error('Invalid JSON response from Gemini API');
}
```

### 7.4 Empty Response 처리

#### ✅ 빈 응답 감지

```typescript
function validateResponse(data: GeminiResponse): void {
  // Candidates 확인
  if (!data.candidates || data.candidates.length === 0) {
    throw new Error('No candidates in response');
  }

  // 텍스트 확인
  const text = data.candidates[0]?.content?.parts?.[0]?.text;
  if (!text || text.trim().length === 0) {
    throw new Error('Empty response from Gemini');
  }

  // Finish reason 확인
  const finishReason = data.candidates[0]?.finishReason;
  if (finishReason !== 'STOP') {
    console.warn(`Unexpected finish reason: ${finishReason}`);
  }
}
```

---

## 8. 토큰 및 비용 관리

### 8.1 Token Counting API

#### ✅ 토큰 수 계산

```typescript
async function countTokens(prompt: string): Promise<number> {
  const endpoint = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-pro:countTokens';

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'x-goog-api-key': process.env.GEMINI_API_KEY!,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      contents: [
        {
          parts: [{ text: prompt }]
        }
      ]
    })
  });

  const data = await response.json();
  return data.totalTokens;
}
```

### 8.2 Usage Metadata 추적

#### ✅ 사용량 저장

```typescript
interface UsageStats {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  timestamp: number;
  model: string;
}

class GeminiUsageTracker {
  private usageHistory: UsageStats[] = [];

  track(usage: UsageStats): void {
    this.usageHistory.push(usage);
    this.saveToFile();
  }

  getTotalUsage(): {
    totalPromptTokens: number;
    totalCompletionTokens: number;
    totalTokens: number;
  } {
    return this.usageHistory.reduce(
      (acc, curr) => ({
        totalPromptTokens: acc.totalPromptTokens + curr.promptTokens,
        totalCompletionTokens: acc.totalCompletionTokens + curr.completionTokens,
        totalTokens: acc.totalTokens + curr.totalTokens
      }),
      { totalPromptTokens: 0, totalCompletionTokens: 0, totalTokens: 0 }
    );
  }

  private saveToFile(): void {
    // .nco-workspace/usage-stats/gemini-usage.json 저장
  }
}
```

### 8.3 비용 추정

#### ✅ 모델별 비용 계산

```typescript
// 2025년 기준 예상 가격 (실제 가격은 공식 문서 확인 필요)
const PRICING = {
  'gemini-pro': {
    input: 0.00025,   // $0.00025 per 1K tokens
    output: 0.0005    // $0.0005 per 1K tokens
  },
  'gemini-1.5-pro': {
    input: 0.00125,
    output: 0.005
  },
  'gemini-1.5-flash': {
    input: 0.000075,
    output: 0.0003
  }
};

function estimateCost(
  model: string,
  promptTokens: number,
  completionTokens: number
): number {
  const pricing = PRICING[model as keyof typeof PRICING] || PRICING['gemini-pro'];

  const inputCost = (promptTokens / 1000) * pricing.input;
  const outputCost = (completionTokens / 1000) * pricing.output;

  return inputCost + outputCost;
}
```

---

## 9. 모니터링 및 로깅

### 9.1 API 응답 로깅

#### ✅ 요청/응답 로깅

```typescript
class GeminiLogger {
  async logRequest(
    prompt: string,
    model: string,
    timestamp: number
  ): Promise<void> {
    const logEntry = {
      timestamp,
      model,
      promptLength: prompt.length,
      promptPreview: prompt.substring(0, 100)
    };

    console.log('[Gemini Request]', logEntry);
  }

  async logResponse(
    response: string,
    usage: {
      promptTokens: number;
      completionTokens: number;
      totalTokens: number;
    },
    duration: number
  ): Promise<void> {
    const logEntry = {
      responseLength: response.length,
      usage,
      duration,
      timestamp: Date.now()
    };

    console.log('[Gemini Response]', logEntry);
  }

  async logError(
    error: Error,
    context: {
      model: string;
      prompt: string;
      timestamp: number;
    }
  ): Promise<void> {
    const logEntry = {
      error: error.message,
      context,
      timestamp: Date.now()
    };

    console.error('[Gemini Error]', logEntry);
  }
}
```

### 9.2 Rate Limit 헤더 모니터링

#### ✅ 헤더 추출 및 로깅

```typescript
function monitorRateLimitHeaders(response: Response): void {
  const headers = {
    rateLimit: response.headers.get('x-rate-limit-limit'),
    rateLimitRemaining: response.headers.get('x-rate-limit-remaining'),
    rateLimitReset: response.headers.get('x-rate-limit-reset'),
    retryAfter: response.headers.get('retry-after')
  };

  if (headers.rateLimitRemaining) {
    const remaining = parseInt(headers.rateLimitRemaining);
    if (remaining < 10) {
      console.warn(`Low rate limit remaining: ${remaining}`);
    }
  }

  console.log('[Rate Limit Headers]', headers);
}
```

### 9.3 Usage Metrics Tracking

#### ✅ 메트릭 수집

```typescript
interface GeminiMetrics {
  totalRequests: number;
  successfulRequests: number;
  failedRequests: number;
  rateLimitErrors: number;
  totalTokens: number;
  totalCost: number;
  averageLatency: number;
}

class GeminiMetricsCollector {
  private metrics: GeminiMetrics = {
    totalRequests: 0,
    successfulRequests: 0,
    failedRequests: 0,
    rateLimitErrors: 0,
    totalTokens: 0,
    totalCost: 0,
    averageLatency: 0
  };

  recordSuccess(tokens: number, cost: number, latency: number): void {
    this.metrics.totalRequests++;
    this.metrics.successfulRequests++;
    this.metrics.totalTokens += tokens;
    this.metrics.totalCost += cost;
    this.updateAverageLatency(latency);
  }

  recordFailure(isRateLimit: boolean): void {
    this.metrics.totalRequests++;
    this.metrics.failedRequests++;

    if (isRateLimit) {
      this.metrics.rateLimitErrors++;
    }
  }

  private updateAverageLatency(latency: number): void {
    const total = this.metrics.averageLatency * (this.metrics.successfulRequests - 1);
    this.metrics.averageLatency = (total + latency) / this.metrics.successfulRequests;
  }

  getMetrics(): GeminiMetrics {
    return { ...this.metrics };
  }
}
```

### 9.4 에러 로깅 패턴

#### ✅ 구조화된 에러 로깅

```typescript
function logStructuredError(error: any, context: {
  model: string;
  prompt: string;
  retryCount?: number;
}): void {
  const errorLog = {
    timestamp: new Date().toISOString(),
    error: {
      message: error.message,
      code: error.code,
      status: error.status
    },
    context,
    isRateLimit: isRateLimitError(error.message),
    isRetryable: isRetryableError(error)
  };

  // 파일에 저장
  // .nco-workspace/logs/gemini-errors.jsonl
  fs.appendFileSync(
    '.nco-workspace/logs/gemini-errors.jsonl',
    JSON.stringify(errorLog) + '\n'
  );

  console.error('[Gemini Error]', errorLog);
}
```

---

## 10. 체크리스트

### 10.1 작업 시작 전 (Pre-execution)

#### ✅ 환경 검증

- [ ] `GEMINI_API_KEY` 환경 변수 설정 확인
- [ ] API 키 유효성 검증 (길이, 형식)
- [ ] 네트워크 연결 확인 (HTTPS 접근 가능)
- [ ] Rate Limit 상태 확인 (`rateLimitChecker.isAvailable('gemini')`)
- [ ] 쿨다운 시간 확인 (Rate Limited인 경우)

#### ✅ 설정 검증

```typescript
async function preflightChecks(): Promise<void> {
  // 1. API 키 확인
  if (!process.env.GEMINI_API_KEY) {
    throw new Error('GEMINI_API_KEY not set');
  }

  // 2. Rate Limit 확인
  if (!rateLimitChecker.isAvailable('gemini')) {
    const info = rateLimitChecker.getInfo('gemini');
    throw new Error(
      `Gemini is rate limited. ${info.reason} (retry in ${info.retryAfterFormatted})`
    );
  }

  // 3. 네트워크 연결 테스트
  const healthCheck = await testAPIConnection();
  if (!healthCheck.success) {
    throw new Error('Cannot connect to Gemini API');
  }
}
```

### 10.2 작업 실행 중 (Execution)

#### ✅ 실행 모니터링

- [ ] HTTP 응답 코드 확인 (429, 403, 401 등)
- [ ] Retry-After 헤더 파싱
- [ ] Quota 에러 감지 (`quota_exceeded`, `resource_exhausted`)
- [ ] 타임아웃 감지 및 재시도
- [ ] JSON 파싱 에러 처리

#### ✅ 실시간 체크

```typescript
async function executeWithMonitoring(prompt: string): Promise<string> {
  const startTime = Date.now();

  try {
    // 1. 요청 전 Rate Limit 체크
    if (!rateLimitChecker.isAvailable('gemini')) {
      throw new Error('Rate limited');
    }

    // 2. API 호출
    const response = await callGeminiAPI(prompt);

    // 3. 응답 검증
    validateResponse(response);

    // 4. 메트릭 기록
    const duration = Date.now() - startTime;
    metricsCollector.recordSuccess(
      response.usage.totalTokens,
      estimateCost('gemini-pro', response.usage.promptTokens, response.usage.completionTokens),
      duration
    );

    return response.text;
  } catch (error: any) {
    // 에러 처리
    if (isRateLimitError(error.message)) {
      metricsCollector.recordFailure(true);
      await handleRateLimitError(error);
    } else {
      metricsCollector.recordFailure(false);
    }

    throw error;
  }
}
```

### 10.3 작업 완료 후 (Post-execution)

#### ✅ 사후 검증

- [ ] Rate Limit 이벤트 로깅 (발생 시)
- [ ] Rate Limit 상태 업데이트
- [ ] 사용량 통계 저장 (토큰, 비용)
- [ ] 에러 로그 저장 (실패 시)
- [ ] 다음 작업을 위한 상태 확인

#### ✅ 로깅 및 저장

```typescript
async function postExecutionCleanup(
  result: {
    success: boolean;
    usage?: UsageStats;
    error?: Error;
  }
): Promise<void> {
  // 1. 사용량 저장
  if (result.success && result.usage) {
    usageTracker.track(result.usage);
  }

  // 2. 에러 로깅
  if (!result.success && result.error) {
    logStructuredError(result.error, {
      model: 'gemini-pro',
      prompt: '...'
    });
  }

  // 3. Rate Limit 상태 저장
  if (result.error && isRateLimitError(result.error.message)) {
    await issueLogger.logRateLimit('gemini', {
      retryAfter: 60000
    });
  }
}
```

---

## 11. 통합 예시

### 11.1 완전한 NCO Worker 구현 (TypeScript)

```typescript
// gemini-nco-worker.ts
import fetch from 'node-fetch';
import { rateLimitChecker, rateLimitManager } from './rate-limit-manager';
import { issueLogger } from './issue-logger';

interface GeminiConfig {
  apiKey: string;
  baseUrl: string;
  defaultModel: string;
  defaultTimeout: number;
  maxRetries: number;
}

export class GeminiNCOWorker {
  private config: GeminiConfig;

  constructor() {
    this.config = {
      apiKey: process.env.GEMINI_API_KEY!,
      baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
      defaultModel: 'gemini-pro',
      defaultTimeout: 60000,
      maxRetries: 3
    };
  }

  async execute(
    prompt: string,
    options?: {
      model?: string;
      timeout?: number;
      temperature?: number;
    }
  ): Promise<string> {
    // 1. Pre-flight checks
    await this.preflightChecks();

    // 2. Execute with retry
    return await this.executeWithRetry(
      prompt,
      options?.model || this.config.defaultModel,
      options
    );
  }

  private async preflightChecks(): Promise<void> {
    // API 키 확인
    if (!this.config.apiKey) {
      throw new Error('GEMINI_API_KEY not set');
    }

    // Rate Limit 확인
    if (!rateLimitChecker.isAvailable('gemini')) {
      const info = rateLimitChecker.getInfo('gemini');
      throw new Error(
        `Gemini is rate limited. ${info.reason} (retry in ${info.retryAfterFormatted})`
      );
    }
  }

  private async executeWithRetry(
    prompt: string,
    model: string,
    options?: {
      timeout?: number;
      temperature?: number;
    }
  ): Promise<string> {
    let lastError: Error | undefined;

    for (let attempt = 0; attempt < this.config.maxRetries; attempt++) {
      try {
        const endpoint = `${this.config.baseUrl}/models/${model}:generateContent`;

        const response = await fetch(endpoint, {
          method: 'POST',
          headers: {
            'x-goog-api-key': this.config.apiKey,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            contents: [
              {
                parts: [{ text: prompt }]
              }
            ],
            generationConfig: {
              temperature: options?.temperature || 0.7,
              maxOutputTokens: 2048
            }
          }),
          timeout: options?.timeout || this.config.defaultTimeout
        });

        // HTTP 상태 코드 체크
        if (!response.ok) {
          await this.handleHTTPError(response);
        }

        // 응답 파싱
        const data = await response.json();
        const text = data.candidates?.[0]?.content?.parts?.[0]?.text;

        if (!text) {
          throw new Error('No text in Gemini response');
        }

        return text;
      } catch (error: any) {
        lastError = error;

        // Rate Limit 에러는 재시도하지 않음
        if (isRateLimitError(error.message)) {
          throw error;
        }

        // 마지막 시도인 경우 에러 발생
        if (attempt === this.config.maxRetries - 1) {
          throw error;
        }

        // 지수 백오프
        const backoffMs = Math.pow(2, attempt) * 1000;
        console.warn(`Retry attempt ${attempt + 1} after ${backoffMs}ms...`);
        await this.sleep(backoffMs);
      }
    }

    throw lastError || new Error('Max retries exceeded');
  }

  private async handleHTTPError(response: Response): Promise<void> {
    const data = await response.json();
    const errorMessage = data.error?.message || 'Unknown error';

    // 429 Rate Limit
    if (response.status === 429) {
      const retryAfter = response.headers.get('Retry-After') || '60';
      const cooldownMs = parseInt(retryAfter) * 1000;

      await rateLimitManager.setLimit('gemini', cooldownMs);
      await issueLogger.logRateLimit('gemini', { retryAfter: cooldownMs });

      throw new Error(`Rate limit exceeded. Retry after ${cooldownMs}ms`);
    }

    // 403 Quota Exceeded
    if (response.status === 403 && errorMessage.includes('quota')) {
      const cooldownMs = 10 * 60 * 60 * 1000;  // 10시간

      await rateLimitManager.setLimit('gemini', cooldownMs);
      await issueLogger.logRateLimit('gemini', { retryAfter: cooldownMs });

      throw new Error('Daily quota exceeded. Reset in 10 hours');
    }

    // Resource Exhausted
    if (errorMessage.includes('resource_exhausted')) {
      const cooldownMs = 60000;  // 60초

      await rateLimitManager.setLimit('gemini', cooldownMs);
      throw new Error('Resource exhausted. Retry after 60 seconds');
    }

    // 기타 에러
    throw new Error(`Gemini API error [${response.status}]: ${errorMessage}`);
  }

  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

// Helper functions
function isRateLimitError(message: string): boolean {
  const patterns = [
    'rate limit',
    'quota_exceeded',
    'resource_exhausted',
    '429'
  ];

  const lowerMessage = message.toLowerCase();
  return patterns.some(p => lowerMessage.includes(p));
}

// Export singleton
export const geminiWorker = new GeminiNCOWorker();
```

### 11.2 Bash Worker Script (간단한 구현)

```bash
#!/bin/bash
# gemini-nco-worker.sh

set -e

# 설정
GEMINI_API_KEY="${GEMINI_API_KEY:-}"
BASE_URL="https://generativelanguage.googleapis.com/v1beta"
DEFAULT_MODEL="gemini-pro"
DEFAULT_TIMEOUT=60

# 매개변수
PROMPT="$1"
OUTPUT_FILE="${2:-/tmp/gemini-output.txt}"
MODEL="${3:-$DEFAULT_MODEL}"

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

  # API 키 확인
  if [ -z "$GEMINI_API_KEY" ]; then
    error "GEMINI_API_KEY not set"
  fi

  # API 키 길이 확인
  if [ ${#GEMINI_API_KEY} -lt 30 ]; then
    error "GEMINI_API_KEY appears invalid (too short)"
  fi

  log "✅ Pre-flight checks passed"
}

# 2. API 호출
execute_gemini() {
  log "Executing Gemini API with model: $MODEL"

  local endpoint="${BASE_URL}/models/${MODEL}:generateContent"
  local json_prompt=$(printf '%s' "$PROMPT" | jq -Rs '.')

  # API 호출
  local response=$(curl -s --max-time $DEFAULT_TIMEOUT \
    -w "\n%{http_code}" \
    -H "x-goog-api-key: $GEMINI_API_KEY" \
    -H "Content-Type: application/json" \
    -d @- <<EOF
{
  "contents": [
    {
      "parts": [
        {
          "text": $json_prompt
        }
      ]
    }
  ],
  "generationConfig": {
    "temperature": 0.7,
    "maxOutputTokens": 2048
  }
}
EOF
  )

  # HTTP 상태 코드 추출
  local http_code=$(echo "$response" | tail -n1)
  local body=$(echo "$response" | head -n-1)

  # 에러 체크
  if [ "$http_code" != "200" ]; then
    local error_msg=$(echo "$body" | jq -r '.error.message // "Unknown error"')

    # Rate Limit 감지
    if [ "$http_code" == "429" ]; then
      log "Rate limit detected"
      echo "RATE_LIMIT:60000" >&2
    fi

    # Quota 감지
    if echo "$error_msg" | grep -iq "quota"; then
      log "Quota exceeded detected"
      echo "RATE_LIMIT:36000000" >&2  # 10시간
    fi

    error "API error (HTTP $http_code): $error_msg"
  fi

  # 응답 파싱
  echo "$body" | jq -r '.candidates[0].content.parts[0].text' > "$OUTPUT_FILE"

  log "✅ Execution completed successfully"
}

# 메인 실행
main() {
  preflight_checks
  execute_gemini
}

main "$@"
```

---

## 🔗 관련 문서

- **Gemini API Integration**: `.nco-workspace/docs/cli-ai/GEMINI-API-INTEGRATION.md`
- **Gemini Rate Limit**: `.nco-workspace/docs/cli-ai/GEMINI-RATE-LIMIT.md`
- **Gemini Config**: `.nco-workspace/config/cli-ai/gemini-config.json`
- **AI Rate Limit Policies**: `.nco-workspace/docs/cli-ai/AI-RATE-LIMIT-POLICIES.md`
- **Rate Limit Check Rules**: `.nco-rules/cli-ai/RATE-LIMIT-CHECK-RULES.md`
- **NCO 클라이언트**: `src/lib/nco-client.ts`
- **Rate Limit 파서**: `src/lib/rate-limit-parser.ts`
- **Google AI Docs**: https://ai.google.dev/docs
- **Google AI Pricing**: https://ai.google.dev/pricing

---

## ⚠️ 중요 알림

### 작업 시작 전 필수 확인

- [ ] 이 규칙 문서를 읽었습니까?
- [ ] Gemini API Integration 가이드를 확인했습니까?
- [ ] Rate Limit 정책을 이해했습니까?
- [ ] API 키가 환경 변수에 설정되어 있습니까?
- [ ] Rate Limit 상태를 확인했습니까?

### 핵심 규칙 요약

1. **HTTPS Only**: 모든 API 호출은 HTTPS 프로토콜 사용
2. **API 키 보안**: 환경 변수 사용, 코드에 하드코딩 금지
3. **Rate Limit 체크**: 작업 전 반드시 `rateLimitChecker.isAvailable('gemini')` 확인
4. **HTTP 429 처리**: Retry-After 헤더 파싱 및 쿨다운 적용
5. **Quota 관리**: quota_exceeded 시 10시간 쿨다운
6. **에러 처리**: HTTP 상태 코드별 적절한 처리
7. **타임아웃 설정**: 기본 60초, 재시도 시 증가

---

**작성일**: 2025-01-16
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
