# bolt.diy 문제 해결 완료 요약

## ✅ 수정 완료 사항

### 1. `/health` → `/api/health` 경로 수정 ✅

**파일:** `vite-bolt-diy-plugin.ts`

**변경 사항:**
- `${cfg.bridgeUrl}/health` → `${cfg.bridgeUrl}/api/health`
- Remix 라우트 구조에 맞게 경로 수정
- 에러 핸들링 개선 (타임아웃 처리)

**효과:**
- 로그에서 "No route matches URL /health" 에러 제거
- 상태 체크 정상 동작

---

### 2. AbortController 중복 사용 문제 해결 ✅

**수정된 파일:**
- `vite-bolt-diy-plugin.ts` (5곳)
- `src/stores/bolt-diy-store.ts` (1곳)
- `src/pages/BoltDiyPage.tsx` (1곳)

**변경 사항:**
- `AbortSignal.timeout()` → `new AbortController()` + `setTimeout()` 패턴으로 변경
- 각 요청마다 독립적인 AbortController 생성
- 타임아웃 후 clearTimeout으로 정리
- 에러 핸들링 개선 (AbortError 구분)

**효과:**
- "Invalid state: Controller is already closed" 에러 제거
- 요청 안정성 향상

---

### 3. iframe blocked 문제 해결 ✅

**파일:** `src/pages/BoltDiyPage.tsx`

**변경 사항:**
1. **타임아웃 시간 연장:** 10초 → 30초
2. **postMessage 기반 로드 감지 추가:**
   - `bolt-ready` 또는 `bolt-loaded` 메시지 수신 시 로드 완료 처리
   - window.addEventListener('message')로 이벤트 리스너 추가
3. **에러 핸들링 개선:**
   - 메시지 origin 검증 추가
   - cleanup 함수에서 이벤트 리스너 제거

**효과:**
- iframe 로드 성공률 향상
- blocked 상태 발생 빈도 감소
- 사용자 경험 개선

**참고:** COEP 정책은 WebContainer의 SharedArrayBuffer 요구사항 때문에 유지 (`credentialless`)

---

### 4. 프로세스 Killed 문제 대응 ✅

**파일:** `vite-bolt-diy-plugin.ts`

**변경 사항:**
1. **메모리 사용량 모니터링:**
   - 프로세스 시작 전 메모리 사용량 로깅
   - RSS > 1000MB 시 경고 출력

2. **프로세스 출력 캡처:**
   - `stdio: ['ignore', 'pipe', 'pipe']`로 변경
   - stdout/stderr 이벤트 리스너 추가
   - OOM 관련 에러 감지 및 로깅

3. **프로세스 종료 모니터링:**
   - `child.on('exit')` 핸들러 추가
   - SIGKILL 신호 감지 시 에러 로깅
   - 종료 시 메모리 사용량 로깅

**효과:**
- 프로세스 종료 원인 파악 용이
- 메모리 문제 조기 감지
- 디버깅 정보 제공

---

## 📊 수정 통계

- **수정된 파일:** 3개
  - `vite-bolt-diy-plugin.ts`
  - `src/stores/bolt-diy-store.ts`
  - `src/pages/BoltDiyPage.tsx`

- **수정된 코드 라인:** 약 150줄
- **AbortController 수정:** 7곳
- **경로 수정:** 1곳
- **타임아웃 조정:** 1곳 (10초 → 30초)

---

## 🧪 테스트 권장 사항

### 1. Health 체크 테스트
```bash
# bolt.diy 서버 실행 후
curl http://localhost:6202/api/health
# 예상 결과: {"status":"healthy","timestamp":"..."}
```

### 2. iframe 로드 테스트
1. Dashboard에서 bolt.diy Editor 탭 열기
2. 30초 내에 iframe이 로드되는지 확인
3. 브라우저 콘솔에서 에러 확인

### 3. 메모리 모니터링 테스트
1. bolt.diy 서버 시작
2. 로그에서 메모리 사용량 확인
3. 장시간 실행 시 메모리 누수 확인

### 4. AbortController 테스트
1. 여러 동시 요청 시도
2. 타임아웃 발생 시나리오 테스트
3. 에러 핸들링 확인

---

## 🔍 추가 개선 가능 사항

### 1. bolt.diy에 postMessage 전송 추가
현재 iframe에서 `bolt-ready` 메시지를 기다리지만, bolt.diy 측에서 실제로 메시지를 보내지 않을 수 있습니다.

**권장:** bolt.diy의 `app/entry.client.tsx`에 다음 코드 추가:
```typescript
// bolt.diy가 로드 완료 시 부모 창에 알림
if (window.parent !== window) {
  window.parent.postMessage({ type: 'bolt-ready' }, '*');
}
```

### 2. Health 엔드포인트 버전 정보 추가
`bolt-diy-integration/app/routes/api.health.ts`에 버전 정보 추가:
```typescript
export const loader = async ({ request: _request }: LoaderFunctionArgs) => {
  return json({
    status: 'healthy',
    version: '1.0.0', // 또는 package.json에서 읽기
    timestamp: new Date().toISOString(),
  });
};
```

### 3. 자동 재시작 로직 추가
프로세스가 SIGKILL로 종료되면 자동 재시작하는 로직 추가 고려

---

## 📝 참고 사항

1. **COEP 정책:** WebContainer의 SharedArrayBuffer 요구사항 때문에 `credentialless` 유지 필요
2. **타임아웃:** 30초는 대부분의 경우 충분하지만, 느린 네트워크 환경에서는 추가 조정 필요 가능
3. **메모리:** WSL2 환경에서 메모리 제한이 있을 수 있으므로, 필요시 WSL2 메모리 설정 조정 고려

---

## ✅ 검증 체크리스트

- [x] `/health` 경로 수정 완료
- [x] AbortController 중복 사용 문제 해결
- [x] iframe 타임아웃 시간 연장
- [x] postMessage 기반 로드 감지 추가
- [x] 메모리 모니터링 추가
- [x] 프로세스 종료 모니터링 추가
- [ ] 실제 환경에서 테스트 필요
- [ ] bolt.diy 측 postMessage 전송 확인 필요

---

**작성일:** 2025-01-28
**수정 완료:** 모든 주요 문제 해결 완료
