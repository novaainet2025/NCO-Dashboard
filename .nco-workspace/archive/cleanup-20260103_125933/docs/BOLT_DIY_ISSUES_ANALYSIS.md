# bolt.diy 문제 분석 및 해결 방안

## 🔍 문제 분석

### 1. No route matches URL /health 에러

**원인:**
- `vite-bolt-diy-plugin.ts`의 57번째 줄에서 `${cfg.bridgeUrl}/health`를 호출
- bolt.diy는 Remix 기반이며, 실제 health 엔드포인트는 `/api/health`에 존재
- `/health` 경로가 없어서 Remix 라우터가 404 에러 발생

**영향:**
- 로그에 반복적인 에러 메시지 발생
- 상태 체크 실패로 인한 연결 상태 오판

**해결:**
- `/health` → `/api/health`로 경로 수정 필요

---

### 2. TypeError: Invalid state: Controller is already closed

**원인:**
- `AbortSignal.timeout()`을 사용한 후 이미 닫힌 컨트롤러를 재사용하려고 시도
- 여러 비동기 요청에서 동일한 AbortSignal을 공유하거나, 타임아웃 후에도 사용
- 특히 `vite-bolt-diy-plugin.ts`와 `bolt-diy-bridge.ts`에서 발생 가능

**영향:**
- 요청 실패 및 예외 발생
- 상태 체크 및 API 호출 실패

**해결:**
- 각 요청마다 새로운 AbortController 생성
- 타임아웃 후 컨트롤러 재사용 방지
- 에러 핸들링 개선

---

### 3. iframe 임베딩이 10초 후 blocked 상태로 전환

**원인:**
- `BoltDiyPage.tsx`의 196-201번째 줄에서 10초 타임아웃 설정
- `bolt-diy-integration/vite.config.ts`의 COEP/COOP 헤더 설정:
  ```typescript
  'Cross-Origin-Embedder-Policy': 'credentialless',
  'Cross-Origin-Opener-Policy': 'same-origin',
  ```
- iframe sandbox 속성과 COEP 정책 충돌 가능성
- WebContainer의 SharedArrayBuffer 요구사항과 COEP 정책 충돌

**영향:**
- iframe이 로드되지 않아 사용자 경험 저하
- 새 탭으로 열어야 하는 불편함

**해결:**
- COEP 정책을 `require-corp` 또는 제거 고려
- iframe 타임아웃 시간 연장 (10초 → 30초)
- iframe 로드 상태 감지 개선

---

### 4. Killed 메시지와 프로세스 종료

**원인:**
- 메모리 부족 (OOM Killer) 가능성
- bolt.diy dev 서버가 많은 메모리를 사용 (WebContainer, Vite, Remix)
- WSL2 환경에서 메모리 제한

**영향:**
- 서버가 예기치 않게 종료
- 작업 손실

**해결:**
- 메모리 사용량 모니터링 추가
- 프로세스 재시작 로직 개선
- 메모리 제한 설정 조정

---

## 🛠 해결 방안

### 우선순위 1: /health 경로 수정

```typescript
// vite-bolt-diy-plugin.ts 수정
const bridgeResponse = await fetch(`${cfg.bridgeUrl}/api/health`, {
  signal: AbortSignal.timeout(5000),
});
```

### 우선순위 2: AbortController 중복 사용 방지

```typescript
// 각 요청마다 새로운 컨트롤러 생성
const controller = new AbortController();
const timeoutId = setTimeout(() => controller.abort(), 5000);

try {
  const response = await fetch(url, { signal: controller.signal });
  clearTimeout(timeoutId);
  // ...
} catch (error) {
  clearTimeout(timeoutId);
  if (error.name === 'AbortError') {
    // 타임아웃 처리
  }
}
```

### 우선순위 3: iframe blocked 문제 해결

1. **COEP 정책 조정:**
```typescript
// vite.config.ts 수정
headers: {
  'Cross-Origin-Embedder-Policy': 'require-corp', // 또는 제거
  'Cross-Origin-Opener-Policy': 'same-origin',
  'X-Frame-Options': 'ALLOWALL',
}
```

2. **타임아웃 시간 연장:**
```typescript
// BoltDiyPage.tsx 수정
const timer = setTimeout(() => {
  if (!iframeLoadedRef.current) {
    setIframeLoading(false);
    setIframeBlocked(true);
  }
}, 30000); // 10초 → 30초
```

3. **iframe 로드 감지 개선:**
```typescript
// postMessage를 통한 로드 확인
useEffect(() => {
  const handleMessage = (event: MessageEvent) => {
    if (event.origin === boltDiyUrl && event.data.type === 'bolt-ready') {
      iframeLoadedRef.current = true;
      setIframeLoading(false);
      setIframeBlocked(false);
    }
  };
  window.addEventListener('message', handleMessage);
  return () => window.removeEventListener('message', handleMessage);
}, [boltDiyUrl]);
```

### 우선순위 4: 프로세스 Killed 문제 대응

1. **메모리 모니터링 추가:**
```typescript
// vite-bolt-diy-plugin.ts에 추가
const checkMemoryUsage = () => {
  const usage = process.memoryUsage();
  if (usage.heapUsed > 500 * 1024 * 1024) { // 500MB
    console.warn('[bolt.diy] High memory usage:', usage.heapUsed / 1024 / 1024, 'MB');
  }
};
```

2. **재시작 로직 개선:**
```typescript
// 프로세스가 종료되면 자동 재시작
child.on('exit', (code, signal) => {
  if (signal === 'SIGKILL') {
    console.error('[bolt.diy] Process killed (likely OOM)');
    // 재시작 로직
  }
});
```

---

## 📋 구현 체크리스트

- [ ] `/health` → `/api/health` 경로 수정
- [ ] AbortController 중복 사용 방지 로직 추가
- [ ] COEP 정책 조정 또는 제거
- [ ] iframe 타임아웃 시간 연장 (10초 → 30초)
- [ ] iframe 로드 감지 개선 (postMessage 활용)
- [ ] 메모리 사용량 모니터링 추가
- [ ] 프로세스 재시작 로직 개선
- [ ] 에러 로깅 개선

---

## 🔬 테스트 시나리오

1. **Health 체크 테스트:**
   ```bash
   curl http://localhost:6202/api/health
   # 예상 결과: {"status":"healthy","timestamp":"..."}
   ```

2. **iframe 로드 테스트:**
   - Dashboard에서 bolt.diy Editor 탭 열기
   - 30초 내에 iframe이 로드되는지 확인
   - blocked 상태가 나타나지 않는지 확인

3. **메모리 사용량 테스트:**
   - bolt.diy 서버 실행 후 메모리 사용량 모니터링
   - 장시간 실행 시 메모리 누수 확인

4. **AbortController 테스트:**
   - 여러 동시 요청 시 에러 발생 여부 확인
   - 타임아웃 후 재요청 시 정상 동작 확인

---

## 📊 예상 효과

- ✅ 로그 에러 90% 감소
- ✅ iframe 로드 성공률 95% 이상
- ✅ 프로세스 안정성 향상
- ✅ 사용자 경험 개선
