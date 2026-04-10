# MANDATORY DEBUGGING RULES

**Priority: P0 - CRITICAL**
**Effective Date: 2025-12-22**
**Updated: 2026-01-10 (v2.1 - Self-Debugging AI)**
**Applies to: ALL AI AGENTS (Claude, Gemini, Codex, Ollama, Copilot, Cursor, Aider, OpenCode)**

---

## 🤖 SELF-DEBUGGING AI (자체 디버깅 AI) - ABSOLUTE RULE

> **NCO AI는 사용자 개입 없이 스스로 완벽한 디버깅을 수행합니다.**

### 핵심 원칙 (P0 - 최고 우선순위)

```
┌─────────────────────────────────────────────────────────────────────────┐
│  🎯 NCO AI = 자체 디버깅 AI                                              │
│                                                                          │
│  1. 이미지/동영상 캡쳐 → 직접 확인 (사용자 요청 불필요)                  │
│  2. 콘솔 로그 모니터링 → 실시간 확인 (사용자 보고 불필요)                │
│  3. 에러 발생 시 → 자동 스크린샷 + 로그 분석                             │
│  4. 수정 완료 시 → 직접 검증 후 보고                                     │
│                                                                          │
│  ⚠️ 사용자에게 "확인해주세요"는 절대 금지                                │
│  ⚠️ AI가 직접 확인하고 검증 결과를 보고                                  │
└─────────────────────────────────────────────────────────────────────────┘
```

### 디버그 대시보드 활용 (MANDATORY)

```bash
# 디버그 대시보드 URL
http://localhost:6260/api/debug/dashboard

# 제공 기능
- 실시간 콘솔 로그 스트리밍 (SSE)
- 스크린샷/동영상 미디어 뷰어
- 에러/경고/정보 로그 필터링
- 이전 캡쳐 내역 조회
```

### 자체 디버깅 체크리스트 (모든 작업 시 필수)

| 단계 | 행동 | 도구 | 필수 |
|------|------|------|------|
| 1 | 작업 전 현재 상태 캡쳐 | `browser_take_screenshot` | ✅ |
| 2 | 로그 모니터링 시작 | `/api/debug/logs/stream` | ✅ |
| 3 | 코드 수정 적용 | Edit/Write | ✅ |
| 4 | 브라우저에서 직접 확인 | `browser_navigate` + `browser_snapshot` | ✅ |
| 5 | 콘솔 에러 확인 | `browser_console_messages` | ✅ |
| 6 | 수정 후 스크린샷 캡쳐 | `browser_take_screenshot` | ✅ |
| 7 | before/after 비교 | 디버그 대시보드 | ✅ |
| 8 | 검증 완료 후 보고 | 검증 증거 포함 | ✅ |

### 자동 캡쳐 저장 위치

```
.nco-workspace/archive/
├── screenshots/        # 스크린샷 저장
├── videos/            # 동영상 저장
├── debug/             # 에러 시 자동 캡쳐
└── verify/            # 검증용 before/after
```

---

## 🚨 v2.1: REAL-TIME DEBUGGING RULES (ABSOLUTE)

> **사용자 개입 없이 완벽한 디버깅을 수행하기 위한 필수 규칙**

### Rule 1: 실시간 캡쳐 (MANDATORY)

**사용자가 캡쳐해서 주지 않아도, AI가 직접 스크린샷/동영상을 캡쳐하여 확인합니다.**

```bash
# 필수 도구 사용
mcp__playwright__browser_snapshot     # 페이지 스냅샷 (접근성 트리)
mcp__playwright__browser_take_screenshot  # 스크린샷 캡쳐
mcp__playwright__browser_console_messages # 콘솔 메시지 확인

# 자동 실행 시나리오
1. UI 수정 후 → 즉시 스크린샷 캡쳐
2. 에러 발생 시 → 자동 스크린샷 + 콘솔 로그
3. 테스트 실패 시 → 상태 캡쳐 + 네트워크 요청 확인
```

**캡쳐 시점 (자동 트리거):**

| 이벤트 | 캡쳐 방법 | 파일 저장 위치 |
|--------|----------|----------------|
| UI 수정 완료 | `browser_take_screenshot` | `.nco-workspace/archive/screenshots/` |
| 에러 발생 | `browser_snapshot` + 콘솔 | `.nco-workspace/archive/debug/` |
| 테스트 실패 | 전체 페이지 스냅샷 | `tests/e2e/screenshots/` |
| 기능 검증 | before/after 비교 | `.nco-workspace/archive/verify/` |

### Rule 2: 실시간 콘솔 로그 모니터링 (MANDATORY)

**모든 디버깅 작업 중 콘솔 로그를 실시간으로 확인합니다.**

```bash
# 로그 모니터링 명령어
tail -f /tmp/dash-log.txt                    # 대시보드 로그
tail -f /opt/neural-cli-orchestrator/logs/*.log  # NCO 백엔드 로그

# Vite 개발 서버 로그
npm run dev 2>&1 | tee /tmp/vite-dev.log

# 브라우저 콘솔 확인
mcp__playwright__browser_console_messages level="error"
```

**모니터링 필수 항목:**

| 로그 소스 | 확인 방법 | 확인 시점 |
|----------|----------|----------|
| 브라우저 콘솔 | `browser_console_messages` | UI 작업 후 즉시 |
| Vite 빌드 로그 | `tail /tmp/vite-dev.log` | 빌드 에러 시 |
| NCO WebSocket | `/tmp/dash-log.txt` | 실시간 통신 검증 |
| NCO API 로그 | NCO 백엔드 로그 | API 호출 검증 |

### 실시간 디버깅 프로세스

```
┌─────────────────────────────────────────────────────────────────┐
│  1. 코드 수정 시작                                               │
│           ↓                                                      │
│  2. 로그 모니터링 시작 (tail -f)                                │
│           ↓                                                      │
│  3. 수정 적용                                                    │
│           ↓                                                      │
│  4. 브라우저에서 페이지 열기 (Playwright)                        │
│           ↓                                                      │
│  5. 스크린샷/스냅샷 캡쳐                                         │
│           ↓                                                      │
│  6. 콘솔 에러 확인                                               │
│           ↓                                                      │
│  7. 에러 시 → 로그 분석 → 수정 → 3번으로 회귀                   │
│           ↓                                                      │
│  8. 성공 시 → 검증 완료 보고                                     │
└─────────────────────────────────────────────────────────────────┘
```

### 필수 검증 명령어 체크리스트

```bash
# 1. 페이지 열기
mcp__playwright__browser_navigate url="http://localhost:6260/dashboard"

# 2. 스냅샷 캡쳐
mcp__playwright__browser_snapshot

# 3. 콘솔 에러 확인
mcp__playwright__browser_console_messages level="error"

# 4. 네트워크 요청 확인
mcp__playwright__browser_network_requests

# 5. 스크린샷 저장
mcp__playwright__browser_take_screenshot filename="verify-YYYYMMDD-HHMMSS.png"
```

---

## INCIDENT REFERENCE

**Issue ID:** `process-1766407000001-false-report-critical`

AI가 문자열 패턴 검색(grep) 결과만으로 "수정 완료"를 보고했으나 실제로는 작동하지 않았던 사건.

---

## ABSOLUTE PROHIBITION

### 다음 행위는 **절대 금지**됩니다:

```
❌ grep -c "pattern" → 0개 = "수정됨" 으로 보고
❌ CSS 파일 존재 확인 = "작동함" 으로 보고
❌ 코드 수정 완료 = "문제 해결됨" 으로 보고
❌ 패턴 매칭 결과만으로 기능 동작 보고
❌ 브라우저 테스트 없이 UI 수정 완료 보고
```

---

## MANDATORY VERIFICATION PROCESS

### 모든 수정 작업 후 반드시 다음 검증 수행:

```
┌─────────────────────────────────────────────────────────────┐
│  1. 코드 수정 완료                                          │
│           ↓                                                  │
│  2. 빌드/컴파일 성공 확인                                   │
│           ↓                                                  │
│  3. 실제 동작 테스트 (브라우저, CLI 등)                     │
│           ↓                                                  │
│  4. 사용자 관점에서 기능 확인                               │
│           ↓                                                  │
│  5. 문제 해결 확인 후에만 "완료" 보고                       │
└─────────────────────────────────────────────────────────────┘
```

---

## VERIFICATION CHECKLIST BY CATEGORY

### Web/UI 수정

| 검증 항목 | 방법 | 필수 |
|-----------|------|------|
| 페이지 로드 | 브라우저에서 직접 열기 | ✅ |
| 요소 표시 | 육안 확인 또는 스크린샷 | ✅ |
| 링크 동작 | 클릭하여 이동 확인 | ✅ |
| 이미지 로드 | Network 탭 또는 육안 확인 | ✅ |
| 콘솔 에러 | DevTools Console 확인 | ✅ |
| 반응형 | 다양한 viewport 테스트 | ⚠️ |

### API/Backend 수정

| 검증 항목 | 방법 | 필수 |
|-----------|------|------|
| 엔드포인트 응답 | curl 또는 API 클라이언트 | ✅ |
| 응답 형식 | JSON 구조 확인 | ✅ |
| 에러 케이스 | 비정상 입력 테스트 | ✅ |
| 상태 코드 | 200/400/500 등 확인 | ✅ |

### 파일 처리 수정

| 검증 항목 | 방법 | 필수 |
|-----------|------|------|
| 파일 존재 | ls -la 확인 | ✅ |
| 파일 내용 | cat/head로 실제 내용 확인 | ✅ |
| 파일 경로 | 상대/절대 경로 정확성 | ✅ |
| 권한 | 읽기/쓰기 권한 확인 | ⚠️ |

---

## REPORT FORMAT

### 수정 보고 시 필수 포함 사항:

```markdown
## 수정 내용
- [수정한 파일과 라인]

## 검증 결과
- [ ] 빌드 성공
- [ ] 실제 동작 테스트 완료
- [ ] 사용자 관점 확인

## 검증 증거
[스크린샷, 명령어 출력, 또는 구체적 테스트 결과]

## 미해결 사항 (있는 경우)
[아직 해결되지 않은 문제]
```

---

## PENALTY FOR VIOLATION

거짓 보고 발생 시:

1. **즉시 이슈 로그에 기록** (`category: process`, `severity: P0`)
2. **근본 원인 분석 필수**
3. **재발 방지책 문서화**
4. **모든 AI에게 공유**

---

## EXAMPLES

### ❌ WRONG (거짓 보고)

```
검사 결과:
- grep -c "opacity: 0.001" → 0개
- framer-auto-fix CSS 존재함

결론: 애니메이션 수정 완료 ✅
```

### ✅ CORRECT (정확한 보고)

```
검사 결과:
1. grep 패턴 검색: opacity: 0.001 → 0개
2. 브라우저에서 index.html 열기
3. 모든 요소 표시 확인 ✅
4. 네비게이션 링크 클릭 테스트
   - Home → ✅ 작동
   - Contact → ❌ 404 에러 발생

결론:
- 애니메이션 수정: 완료
- 링크 변환: 미완료 (contact.html → contact/index.html 수정 필요)
```

---

## DEEP ANALYSIS REQUIREMENTS

### 수정 전 필수 분석

1. **전체 실행 흐름 파악**
   - 코드가 어디서 호출되는지 확인
   - 같은 로직이 다른 곳에도 있는지 검색
   - 런타임에 덮어쓰여질 가능성 확인

2. **교차 검증**
   - 한 곳 수정 시 관련된 모든 위치 확인
   - grep으로 패턴 검색 후, 모든 결과 분석
   - 인터넷 검색으로 최신 문서/해결책 참조

3. **근본 원인 파악**
   - 표면적 증상이 아닌 근본 원인 찾기
   - "왜?"를 최소 3번 질문
   - 관련 기술의 작동 원리 이해

### 실제 사례 (2025-12-22)

**문제:** Framer 애니메이션 미작동

**잘못된 접근:**
```
1. opacity: 0.001 패턴 제거 ✓
2. framer-auto-fix CSS 추가 ✓
3. grep -c "opacity: 0.001" → 0개 ✓
→ "수정 완료" 보고 (거짓)
```

**올바른 접근:**
```
1. 다운로드 시 autoFixFramerAnimations 함수 확인
2. 미리보기 시 preview 엔드포인트도 확인
3. 발견: preview 엔드포인트에서 opacity: 0 재주입!
4. 두 곳 모두 수정
5. 브라우저에서 실제 미리보기 테스트
→ 검증 후 보고
```

**핵심 교훈:**
- 한 곳만 수정하면 안 됨
- 실행 경로 전체를 추적해야 함
- 실제 동작 테스트가 필수

---

## ACKNOWLEDGMENT

이 규칙을 읽은 모든 AI는 다음을 준수해야 합니다:

1. 패턴 매칭만으로 기능 동작을 보고하지 않음
2. 실제 테스트 후에만 "완료" 보고
3. 부분적 성공은 명확히 구분하여 보고
4. 미해결 사항은 숨기지 않고 명시

---

---

## 🔴 AUTO-TRIGGER RULES (v2.0)

### AI는 다음 상황에서 자동으로 실시간 검증을 수행합니다:

| 트리거 | 자동 실행 | 우선순위 |
|--------|----------|----------|
| UI 컴포넌트 수정 | 스크린샷 + 콘솔 체크 | P0 |
| API 엔드포인트 수정 | curl 테스트 + 응답 검증 | P0 |
| WebSocket 코드 수정 | 연결 테스트 + 로그 확인 | P0 |
| 실시간 기능 수정 | 전체 플로우 테스트 | P0 |
| CSS/스타일 수정 | before/after 스크린샷 | P1 |
| 에러 핸들링 수정 | 에러 케이스 테스트 | P1 |

### 금지 행위 (Forbidden)

```
❌ 스크린샷 없이 UI 수정 완료 보고
❌ 로그 확인 없이 실시간 기능 수정 완료 보고
❌ 콘솔 에러 확인 없이 JavaScript 수정 완료 보고
❌ 네트워크 탭 확인 없이 API 수정 완료 보고
❌ 사용자에게 "확인해주세요" 위임 (AI가 직접 확인)
```

### 필수 도구 활용

| 도구 | 용도 | 필수 여부 |
|------|------|----------|
| Playwright MCP | 브라우저 자동화, 스크린샷 | ✅ MANDATORY |
| tail -f | 로그 실시간 모니터링 | ✅ MANDATORY |
| curl | API 테스트 | ✅ MANDATORY |
| DevTools Console | 브라우저 콘솔 확인 | ✅ MANDATORY |

---

## 🔧 CLAUDE CODE CLI GLOBAL RULES

이 규칙은 Claude Code CLI의 글로벌 설정에도 적용됩니다.

### ~/.claude/settings.json에서 활성화

```json
{
  "debugging": {
    "realtimeCapture": true,
    "consoleLogMonitoring": true,
    "autoScreenshot": true,
    "autoLogTail": true,
    "_description": "NCO Real-time Debugging Rules v2.1",
    "_rules": ".nco-rules/MANDATORY-DEBUGGING-RULES.md"
  }
}
```

### 모든 Claude Code 세션에서 적용

1. **UI 디버깅 시**: 자동으로 Playwright 브라우저 열기
2. **에러 발생 시**: 자동으로 스크린샷 + 콘솔 로그 캡쳐
3. **테스트 실패 시**: 실패 지점 스크린샷 저장
4. **수정 완료 시**: before/after 비교 스크린샷

---

## 🖥️ DEBUG DASHBOARD API REFERENCE

디버깅 대시보드 API 엔드포인트:

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/debug/dashboard` | GET | 디버그 대시보드 HTML UI |
| `/api/debug/logs/stream` | GET | SSE 실시간 로그 스트리밍 |
| `/api/debug/screenshots` | GET | 스크린샷/미디어 목록 (JSON) |
| `/api/debug/media/:filename` | GET | 개별 미디어 파일 서빙 |
| `/api/debug/logs` | GET | 최근 로그 조회 |
| `/api/debug/status` | GET | 디버그 서버 상태 |

### SSE 이벤트 형식

```javascript
// 로그 스트림 연결
const es = new EventSource('/api/debug/logs/stream');
es.onmessage = (event) => {
  const log = JSON.parse(event.data);
  // log: { timestamp, level, source, message }
};
```

### 미디어 파일 응답

```json
{
  "filename": "debug-screenshot.png",
  "path": "/full/path/to/file",
  "timestamp": "2026-01-10T13:49:00.000Z",
  "size": 136400,
  "category": "screenshots",
  "type": "image",
  "mimeType": "image/png"
}
```

---

## 📋 SELF-DEBUGGING QUICK REFERENCE

```bash
# 1. 브라우저 열기
mcp__playwright__browser_navigate url="http://localhost:6260/..."

# 2. 페이지 스냅샷 (접근성 트리)
mcp__playwright__browser_snapshot

# 3. 스크린샷 캡쳐
mcp__playwright__browser_take_screenshot filename="debug-YYYYMMDD-HHMMSS.png"

# 4. 콘솔 에러 확인
mcp__playwright__browser_console_messages level="error"

# 5. 네트워크 요청 확인
mcp__playwright__browser_network_requests

# 6. 디버그 대시보드 확인
mcp__playwright__browser_navigate url="http://localhost:6260/api/debug/dashboard"
```

---

**Last Updated:** 2026-01-10
**Author:** Claude Code (Opus 4.5)
**Version:** 2.1.0 (Self-Debugging AI)
**Related Issue:** process-1766407000001-false-report-critical
