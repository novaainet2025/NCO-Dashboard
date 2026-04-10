# CLI AI Rate Limit 체크 규칙

> **우선순위**: 🔴 CRITICAL  
> **적용 대상**: 모든 CLI AI  
> **규칙 버전**: 1.0.0

---

## 🚨 절대 규칙 (MANDATORY)

### 모든 CLI AI는 작업 시작 전 반드시 Rate Limit을 체크해야 합니다.

```bash
# ✅ REQUIRED - 작업 전 Rate Limit 체크
if ! rateLimitChecker.isAvailable(provider); then
  # Rate Limit 상태 - 작업 중단
  return error
fi

# 작업 진행
```

---

## 📋 AI별 Rate Limit 체크 방법

### 1. Codex

**체크 방법**:
1. HTTP 응답 코드 확인 (429)
2. Retry-After 헤더 확인
3. X-RateLimit-* 헤더 확인
4. 에러 메시지 파싱

**기본 쿨다운**: 60초

**체크 코드**:
```typescript
// HTTP 응답 체크
if (response.status === 429) {
  const retryAfter = response.headers.get('Retry-After') || '60';
  rateLimitManager.setLimit('codex', parseInt(retryAfter) * 1000);
}

// 에러 메시지 체크
const parsed = parseRateLimitError(errorMessage);
if (parsed.isRateLimit) {
  rateLimitManager.setLimit('codex', parsed.retryAfterMs);
}
```

---

### 2. Claude Code

**체크 방법**:
1. HTTP 응답 코드 확인 (429)
2. Retry-After 헤더 확인
3. 예산 체크 (--max-budget-usd)
4. 에러 메시지 파싱

**기본 쿨다운**: 60초

**체크 코드**:
```typescript
// HTTP 응답 체크
if (response.status === 429) {
  const retryAfter = response.headers.get('Retry-After') || '60';
  rateLimitManager.setLimit('claude-code', parseInt(retryAfter) * 1000);
}

// 예산 체크 (CLI 옵션)
// --max-budget-usd 옵션으로 사전 방지

// 에러 메시지 체크
const parsed = parseRateLimitError(errorMessage);
if (parsed.isRateLimit) {
  rateLimitManager.setLimit('claude-code', parsed.retryAfterMs);
}
```

---

### 3. Copilot

**체크 방법**:
1. HTTP 응답 코드 확인 (429)
2. X-RateLimit-Reset 헤더 확인
3. X-RateLimit-Remaining 헤더 확인
4. 에러 메시지 파싱

**기본 쿨다운**: 60초

**체크 코드**:
```typescript
// HTTP 응답 체크
if (response.status === 429) {
  const resetTime = response.headers.get('X-RateLimit-Reset');
  const cooldownMs = resetTime 
    ? (parseInt(resetTime) * 1000 - Date.now())
    : 60000;
  rateLimitManager.setLimit('copilot', cooldownMs);
}

// 남은 요청 수 확인
const remaining = response.headers.get('X-RateLimit-Remaining');
if (remaining === '0') {
  // Rate limit 임박 경고
}
```

---

### 4. Ollama

**체크 방법**:
1. 에러 메시지 확인 (out of memory, overloaded)
2. 리소스 체크 (메모리 사용량)
3. 타임아웃 에러 확인

**기본 쿨다운**: 5초

**체크 코드**:
```typescript
// 에러 메시지 체크
if (errorMessage.includes('out of memory') || 
    errorMessage.includes('overloaded')) {
  rateLimitManager.setLimit('ollama', 5000); // 5초
}

// 리소스 체크 (선택적)
if (memoryUsage > threshold) {
  // 리소스 부족 경고
}
```

---

### 5. Gemini

**체크 방법**:
1. HTTP 응답 코드 확인 (429)
2. Retry-After 헤더 확인
3. Quota 에러 확인 (일일 할당량)
4. 에러 메시지 파싱

**기본 쿨다운**: 60초 (일반), 24시간 (Quota Exceeded)

**체크 코드**:
```typescript
// HTTP 응답 체크
if (response.status === 429) {
  const retryAfter = response.headers.get('Retry-After') || '60';
  rateLimitManager.setLimit('gemini', parseInt(retryAfter) * 1000);
}

// Quota 체크
if (errorMessage.includes('quota_exceeded')) {
  // 일일 할당량 초과 - 24시간 쿨다운
  rateLimitManager.setLimit('gemini', 24 * 60 * 60 * 1000);
}
```

---

## ✅ NCO Worker 통합 체크 패턴

### 공통 패턴

```typescript
// 1. 작업 전 Rate Limit 체크
if (!rateLimitChecker.isAvailable(provider)) {
  const info = rateLimitChecker.getInfo(provider);
  throw new Error(`Rate limited: ${info.reason} (retry in ${info.retryAfterFormatted})`);
}

// 2. 작업 실행
try {
  const response = await executeTask(provider, prompt);
  
  // 3. 응답에서 Rate Limit 확인
  if (response.status === 429) {
    rateLimitManager.handleResponse(provider, response);
    throw new Error('Rate limited');
  }
  
  return response;
} catch (error) {
  // 4. 에러에서 Rate Limit 확인
  rateLimitManager.handleError(provider, error);
  throw error;
}
```

---

## 🚫 금지 사항

### Rate Limit 체크 없이 작업 시작 금지

- ❌ Rate Limit 체크 없이 작업 시작 금지
- ❌ Rate Limit 상태 무시하고 작업 진행 금지
- ❌ Rate Limit 에러 무시 금지

### 잘못된 Rate Limit 처리 금지

- ❌ 모든 AI에 동일한 쿨다운 시간 적용 금지
- ❌ Rate Limit 에러 메시지 무시 금지
- ❌ Retry-After 헤더 무시 금지

---

## 📊 Rate Limit 체크 체크리스트

### 작업 시작 전

- [ ] Rate Limit 체크 실행
- [ ] Rate Limit 상태 확인
- [ ] 쿨다운 시간 확인
- [ ] 대체 AI 확인 (Rate Limited인 경우)

### 작업 실행 중

- [ ] HTTP 응답 코드 확인
- [ ] Rate Limit 헤더 확인
- [ ] 에러 메시지 파싱

### 작업 완료 후

- [ ] Rate Limit 이벤트 로깅
- [ ] Rate Limit 상태 업데이트
- [ ] 다음 작업을 위한 상태 확인

---

## 🔗 관련 문서

- **Rate Limit 정책**: `.nco-workspace/docs/cli-ai/AI-RATE-LIMIT-POLICIES.md`
- **Rate Limit Parser**: `src/lib/rate-limit-parser.ts`
- **Rate Limit Checker**: `src/lib/rate-limit-checker.ts`
- **Rate Limit Manager**: `.nco-workspace/plugins/rate-limits/lib/rate-limit-manager.ts`

---

**규칙 적용일**: 2025-01-13  
**규칙 버전**: 1.0.0  
**상태**: ✅ 활성화됨
