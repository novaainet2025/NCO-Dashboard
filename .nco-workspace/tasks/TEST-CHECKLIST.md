# NCO IDE Evolution - 테스트 체크리스트

**문서 버전:** 1.0.0
**생성일:** 2025-11-26
**프로젝트:** Antigravity-NCO

---

## 1. 테스트 전략 개요

### 테스트 레벨

| 레벨 | 담당 | 실행 시점 | 도구 |
|------|------|----------|------|
| 단위 테스트 | 각 에이전트 | 작업 완료 즉시 | Vitest |
| 통합 테스트 | AG-09 | 체크포인트 | Playwright |
| E2E 테스트 | AG-09 | Phase 완료 | Playwright |
| 성능 테스트 | AG-10 | Phase 6 | Lighthouse |
| 보안 테스트 | AG-07 | 모든 Phase | Custom |

### 테스트 명령어

```bash
# 전체 테스트
npm run test:all

# 단위 테스트
npm run test:unit

# 통합 테스트
npm run test:integration

# E2E 테스트
npm run test:e2e

# 특정 Phase 테스트
npm run test:e2e -- --grep 'Phase1'

# 특정 영역 테스트
npm run test:editor
npm run test:terminal
npm run test:filesystem
npm run test:security
npm run test:api
```

---

## 2. Phase 1: Foundation 테스트

### 2.1 레이아웃 테스트 (AG-08)

```markdown
## IDELayout 체크리스트

### 렌더링
- [ ] 3열 레이아웃 정상 표시 (File Tree | Editor | Chat)
- [ ] 하단 터미널 영역 표시
- [ ] 초기 로딩 < 2초

### 리사이즈
- [ ] File Tree 너비 조절 (150px ~ 400px)
- [ ] Chat Sidebar 너비 조절 (250px ~ 500px)
- [ ] Terminal 높이 조절 (100px ~ 50vh)
- [ ] 더블클릭 → 기본 크기 복원

### 반응형
- [ ] 1024px: 3열 유지
- [ ] 768px: Chat Sidebar 숨김
- [ ] 640px: File Tree 숨김 (토글 버튼)

### 단축키
- [ ] Cmd+B: File Tree 토글
- [ ] Cmd+L: Chat Sidebar 토글
- [ ] Cmd+J: Terminal 토글

### 테마
- [ ] 다크 모드 적용
- [ ] 라이트 모드 적용
- [ ] 시스템 설정 따름
```

**테스트 파일:** `tests/e2e/layout.spec.ts`

---

### 2.2 Monaco Editor 테스트 (AG-01)

```markdown
## Monaco Editor 체크리스트

### 기본 기능
- [ ] 에디터 로드 < 2초
- [ ] 파일 열기 동작
- [ ] 파일 저장 (Cmd+S)
- [ ] Undo/Redo (Cmd+Z / Cmd+Shift+Z)

### Syntax Highlighting
- [ ] TypeScript (.ts, .tsx)
- [ ] JavaScript (.js, .jsx)
- [ ] CSS (.css, .scss)
- [ ] JSON (.json)
- [ ] Markdown (.md)

### IntelliSense
- [ ] 자동완성 드롭다운 표시
- [ ] 타입 힌트 표시
- [ ] 함수 시그니처 표시
- [ ] Go to Definition (Cmd+Click)

### 탭 시스템
- [ ] 새 탭 열기
- [ ] 탭 닫기 (X 버튼)
- [ ] 탭 닫기 (Cmd+W)
- [ ] 수정된 파일 표시 (●)
- [ ] 탭 드래그 재정렬

### Multi-cursor
- [ ] Cmd+D: 다음 일치 선택
- [ ] Alt+Click: 커서 추가
- [ ] Cmd+Alt+Up/Down: 위/아래 커서

### Minimap
- [ ] 미니맵 표시
- [ ] 미니맵 클릭 → 해당 위치 이동
- [ ] 미니맵 숨기기 옵션
```

**테스트 파일:** `tests/e2e/editor.spec.ts`

---

### 2.3 File Tree 테스트 (AG-02)

```markdown
## File Tree 체크리스트

### 렌더링
- [ ] 프로젝트 루트 표시
- [ ] 폴더 아이콘 표시
- [ ] 파일 확장자별 아이콘
- [ ] 정렬 (폴더 우선, 알파벳순)

### 탐색
- [ ] 폴더 클릭 → 확장/축소
- [ ] 파일 클릭 → 에디터 열기
- [ ] 화살표 키 탐색
- [ ] Enter 키 열기

### 파일 작업
- [ ] 새 파일 생성 (우클릭 메뉴)
- [ ] 새 폴더 생성
- [ ] 이름 변경 (F2)
- [ ] 삭제 (Delete)
- [ ] 복사/붙여넣기

### 검색
- [ ] Cmd+P: 파일 빠른 열기
- [ ] 파일명 필터링
- [ ] 경로 검색

### Git 통합
- [ ] 수정된 파일 표시 (M)
- [ ] 새 파일 표시 (U)
- [ ] 삭제된 파일 표시 (D)
```

**테스트 파일:** `tests/e2e/filetree.spec.ts`

---

### 2.4 Terminal 테스트 (AG-03)

```markdown
## Terminal 체크리스트

### 기본 기능
- [ ] 터미널 렌더링
- [ ] 명령어 입력
- [ ] 출력 스트리밍
- [ ] 프롬프트 표시

### 셸 연결
- [ ] Bash 연결
- [ ] 명령어 실행 (ls, pwd)
- [ ] 환경 변수 접근
- [ ] 작업 디렉토리 표시

### 다중 터미널
- [ ] 새 터미널 탭 생성
- [ ] 탭 전환
- [ ] 탭 닫기
- [ ] 탭 이름 변경

### 복사/붙여넣기
- [ ] 텍스트 선택
- [ ] Cmd+C 복사
- [ ] Cmd+V 붙여넣기
- [ ] 우클릭 메뉴

### 테마
- [ ] 다크 테마
- [ ] 라이트 테마
- [ ] 폰트 크기 조절
```

**테스트 파일:** `tests/e2e/terminal.spec.ts`

---

### 2.5 보안 테스트 (AG-02, AG-07)

```markdown
## Security 체크리스트

### 경로 검증
- [ ] ../ 공격 차단
- [ ] 절대 경로 공격 차단
- [ ] 심볼릭 링크 공격 차단
- [ ] 프로젝트 외부 접근 차단

### 보호 파일
- [ ] .env 읽기 차단
- [ ] .env.local 읽기 차단
- [ ] .git/ 접근 차단
- [ ] package-lock.json 수정 차단
- [ ] .nco-rules/ 수정 차단

### Secret Detection
- [ ] API Key 패턴 감지
- [ ] Password 패턴 감지
- [ ] Token 패턴 감지
- [ ] 감지 시 마스킹 적용

### 파괴적 명령 차단
- [ ] rm -rf 차단
- [ ] rm -r 차단
- [ ] format 차단
- [ ] DROP TABLE 차단
- [ ] DELETE FROM 차단
```

**테스트 파일:** `tests/e2e/security.spec.ts`

---

## 3. Phase 2: Single-File AI 테스트

### 3.1 Inline Edit 테스트 (AG-01)

```markdown
## Inline Edit 체크리스트

### 트리거
- [ ] Cmd+K로 팝업 열기
- [ ] 선택 영역 컨텍스트 표시
- [ ] ESC로 닫기

### AI 연동
- [ ] 프롬프트 입력
- [ ] AI 응답 수신
- [ ] 스트리밍 표시

### Diff View
- [ ] 변경 전/후 표시
- [ ] 추가된 줄 하이라이트 (녹색)
- [ ] 삭제된 줄 하이라이트 (빨간색)
- [ ] 라인 번호 표시

### 액션
- [ ] Accept → 코드 적용
- [ ] Reject → 원복
- [ ] Regenerate → 재생성
- [ ] Copy → 클립보드 복사
```

**테스트 파일:** `tests/e2e/inline-edit.spec.ts`

---

### 3.2 Chat Sidebar 테스트 (AG-08)

```markdown
## Chat Sidebar 체크리스트

### 기본 기능
- [ ] Cmd+L로 토글
- [ ] 메시지 입력
- [ ] 전송 (Enter / 버튼)
- [ ] 히스토리 표시

### 컨텍스트
- [ ] 현재 파일명 표시
- [ ] 선택 영역 표시
- [ ] 자동 컨텍스트 포함

### AI 응답
- [ ] 스트리밍 표시
- [ ] 코드 블록 렌더링
- [ ] Markdown 렌더링
- [ ] 코드 하이라이팅

### Apply to Editor
- [ ] 코드 블록에 버튼 표시
- [ ] 클릭 → 에디터 적용
- [ ] Diff 미리보기
- [ ] 적용 후 피드백
```

**테스트 파일:** `tests/e2e/chat.spec.ts`

---

### 3.3 Pre-Validation 테스트 (AG-07)

```markdown
## Pre-Validation 체크리스트

### Syntax Check
- [ ] 문법 오류 감지
- [ ] 오류 위치 표시
- [ ] 오류 메시지 표시

### Type Check
- [ ] TypeScript 타입 오류 감지
- [ ] 타입 불일치 표시
- [ ] 누락된 타입 표시

### Lint Check
- [ ] ESLint 오류 감지
- [ ] 경고 표시
- [ ] auto-fix 제안

### Import Check
- [ ] 누락된 import 감지
- [ ] 자동 import 제안
- [ ] 사용하지 않는 import 표시

### UI
- [ ] 검증 결과 패널 표시
- [ ] 오류 클릭 → 해당 위치 이동
- [ ] Auto-Fix All 버튼
- [ ] Apply Anyway 버튼
```

**테스트 파일:** `tests/e2e/validation.spec.ts`

---

## 4. Phase 3: Codebase Intelligence 테스트

### 4.1 Indexer 테스트 (AG-05)

```markdown
## Indexer 체크리스트

### 파일 감시
- [ ] 새 파일 감지
- [ ] 파일 수정 감지
- [ ] 파일 삭제 감지
- [ ] 폴더 구조 변경 감지

### AST 파싱
- [ ] 함수 단위 청킹
- [ ] 클래스 단위 청킹
- [ ] 컴포넌트 단위 청킹 (React)
- [ ] 메타데이터 추출 (이름, 파라미터, 타입)

### 임베딩
- [ ] 벡터 생성 성공
- [ ] 배치 처리 (10개씩)
- [ ] 에러 시 재시도

### 점진적 인덱싱
- [ ] 변경된 파일만 재인덱싱
- [ ] 인덱스 캐시 사용
- [ ] 초기 인덱싱 < 30초 (1000파일)
```

**테스트 파일:** `tests/e2e/indexing.spec.ts`

---

### 4.2 Semantic Search 테스트 (AG-05)

```markdown
## Semantic Search 체크리스트

### 검색 정확도
- [ ] "인증 로직" → 인증 관련 파일 반환
- [ ] "API 호출" → API 클라이언트 반환
- [ ] "상태 관리" → Store 파일 반환
- [ ] 정확도 > 80%

### 검색 성능
- [ ] 응답 시간 < 500ms
- [ ] 결과 10개 반환
- [ ] 관련도 순 정렬

### 결과 표시
- [ ] 파일 경로 표시
- [ ] 라인 번호 표시
- [ ] 미리보기 스니펫
- [ ] 클릭 → 파일 열기
```

**테스트 파일:** `tests/e2e/semantic-search.spec.ts`

---

### 4.3 @Symbols 테스트 (AG-04)

```markdown
## @Symbols 체크리스트

### 파싱
- [ ] @File:path 인식
- [ ] @Folder:path 인식
- [ ] @Web 인식
- [ ] @Docs:lib 인식
- [ ] @Git 인식
- [ ] @Claude/@Gemini/@Codex 인식

### 실행
- [ ] @File → 파일 내용 반환
- [ ] @Folder → 디렉토리 구조 반환
- [ ] @Web → 검색 결과 반환
- [ ] @Docs → 문서 내용 반환
- [ ] @Git → Git 정보 반환
- [ ] @Agent → 특정 AI 지정

### 자동완성
- [ ] @ 입력 시 드롭다운
- [ ] 파일/폴더 자동완성
- [ ] 방향키 선택
- [ ] Tab/Enter 확정
```

**테스트 파일:** `tests/e2e/symbols.spec.ts`

---

## 5. Phase 4: Multi-File Composer 테스트

### 5.1 Composer Mode 테스트 (AG-06)

```markdown
## Composer Mode 체크리스트

### UI
- [ ] Cmd+I로 열기
- [ ] 프롬프트 입력
- [ ] 파일 목록 미리보기
- [ ] 진행률 표시

### 파일 생성
- [ ] 여러 파일 동시 생성
- [ ] 파일 경로 정확
- [ ] 내용 정확
- [ ] import 경로 정확

### 의존성 해결
- [ ] import 자동 생성
- [ ] 타입 정의 생성
- [ ] 순환 의존성 감지
- [ ] 의존성 순서 정렬

### 액션
- [ ] Apply All → 모든 파일 적용
- [ ] Review Each → 개별 검토
- [ ] Cancel → 취소
```

**테스트 파일:** `tests/e2e/composer.spec.ts`

---

### 5.2 Rollback 테스트 (AG-07)

```markdown
## Rollback 체크리스트

### 스냅샷
- [ ] Composer 실행 전 자동 생성
- [ ] 스냅샷 ID 표시
- [ ] 파일 목록 기록
- [ ] 24시간 후 자동 삭제

### 롤백
- [ ] One-Click 롤백
- [ ] Diff 미리보기
- [ ] 선택적 롤백 (특정 파일만)
- [ ] 롤백 성공 확인

### 히스토리
- [ ] 최근 10개 유지
- [ ] 타임스탬프 표시
- [ ] 작업 설명 표시
- [ ] 필터링/검색
```

**테스트 파일:** `tests/e2e/rollback.spec.ts`

---

## 6. Phase 5: Terminal Autopilot 테스트

### 6.1 에러 감지 테스트 (AG-03)

```markdown
## Error Detection 체크리스트

### TypeScript 에러
- [ ] 컴파일 에러 감지
- [ ] 파일:라인 파싱
- [ ] 에러 메시지 추출

### ESLint 에러
- [ ] 린트 에러 감지
- [ ] 규칙 ID 파싱
- [ ] 수정 제안 표시

### npm 에러
- [ ] install 실패 감지
- [ ] 버전 충돌 감지
- [ ] 누락 패키지 감지

### UI
- [ ] 에러 배너 표시
- [ ] Auto-Fix 버튼
- [ ] Copy 버튼
- [ ] Explain 버튼
```

**테스트 파일:** `tests/e2e/error-detection.spec.ts`

---

### 6.2 Auto-Fix 테스트 (AG-03)

```markdown
## Auto-Fix 체크리스트

### 타입 오류
- [ ] 타입 수정 제안
- [ ] 미리보기 표시
- [ ] 적용 성공

### Missing Import
- [ ] import 추가 제안
- [ ] 정확한 경로
- [ ] 적용 성공

### Lint 오류
- [ ] auto-fix 제안
- [ ] 여러 오류 동시 수정
- [ ] 적용 성공

### 성공률
- [ ] 전체 성공률 > 70%
- [ ] 실패 시 대안 제안
```

**테스트 파일:** `tests/e2e/auto-fix.spec.ts`

---

## 7. Phase 6: Safety & Polish 테스트

### 7.1 성능 테스트 (AG-10)

```markdown
## Performance 체크리스트

### 로딩 시간
- [ ] 초기 로드 < 3초
- [ ] FCP < 1.5초
- [ ] LCP < 2.5초
- [ ] TTI < 4초

### 번들 크기
- [ ] Total < 5MB
- [ ] Initial JS < 500KB
- [ ] 청크 적절히 분리

### 메모리
- [ ] 유휴 시 < 200MB
- [ ] 작업 시 < 500MB
- [ ] 메모리 릭 없음

### 반응성
- [ ] 입력 지연 < 100ms
- [ ] 애니메이션 60fps
- [ ] 스크롤 부드러움
```

**테스트 파일:** `tests/e2e/performance.spec.ts`

---

### 7.2 최종 통합 테스트 (AG-09)

```markdown
## Full Integration 체크리스트

### 전체 플로우
- [ ] 프로젝트 열기
- [ ] 파일 탐색 및 편집
- [ ] Inline Edit 사용
- [ ] Chat으로 코드 생성
- [ ] Composer로 멀티파일 생성
- [ ] 터미널 빌드
- [ ] 에러 Auto-Fix
- [ ] 롤백 테스트

### 안정성
- [ ] 1시간 연속 사용
- [ ] 메모리 안정
- [ ] 크래시 없음

### 보안
- [ ] 보호 파일 접근 불가
- [ ] 위험 명령 차단
- [ ] 데이터 유출 없음
```

**테스트 파일:** `tests/e2e/full-flow.spec.ts`

---

### 7.3 Network Audit (Centralization Check) - 중앙화 검증

```markdown
## Network Audit 체크리스트

### 외부 API 직접 호출 차단
- [ ] 프론트엔드에서 OpenAI API 직접 호출 시도 → 차단 확인
- [ ] 프론트엔드에서 Anthropic API 직접 호출 시도 → 차단 확인
- [ ] 프론트엔드에서 Google AI API 직접 호출 시도 → 차단 확인
- [ ] 소스코드에 외부 AI API URL 하드코딩 없음 (정적 분석)
- [ ] fetch/axios 호출이 localhost:6200 외 AI 엔드포인트로 가지 않음

### 트래픽 경유 검증
- [ ] 모든 AI 요청이 `http://localhost:6200`을 경유하는지 확인
- [ ] 네트워크 탭에서 외부 AI API 호출 0건 확인
- [ ] Proxy 로그에 모든 AI 트래픽 기록 확인
- [ ] WebSocket 연결도 `ws://localhost:6201`만 사용

### Offline 모드 검증
- [ ] NCO 백엔드 다운 시 IDE 기본 기능 유지
- [ ] Offline 모드에서 로컬 캐시 응답 사용
- [ ] 백엔드 복구 시 자동 재연결
- [ ] 네트워크 에러 시 사용자 친화적 메시지 표시

### Content Security Policy (CSP)
- [ ] CSP 헤더에 외부 AI API 도메인 미포함
- [ ] connect-src에 localhost:6200, localhost:6201만 허용
- [ ] script-src에 외부 스크립트 차단

### 패킷 검사 (심층 검증)
- [ ] Wireshark/Charles로 패킷 캡처 시 외부 AI 트래픽 0건
- [ ] DNS 쿼리에 api.openai.com, api.anthropic.com 없음
- [ ] TLS 핸드셰이크 대상에 외부 AI 서버 없음
```

**테스트 파일:** `tests/e2e/network-audit.spec.ts`
**테스트 명령:** `npm run test:network-audit`

---

### 7.4 Resource Governor Stress Test (극한 상황 테스트)

```markdown
## Resource Governor Stress 체크리스트

### 메모리 부족 시나리오
- [ ] 메모리 70% → WARNING 상태, UI 경고 표시
- [ ] 메모리 85% → P3 이하 작업 자동 중지
- [ ] 메모리 95% → 신규 요청 거부, 긴급 GC 실행
- [ ] 메모리 95%+ → Emergency Handler 프로세스 킬 후 복구

### WSL 환경 특수 테스트
- [ ] WSL 메모리 제한(wsl.conf) 도달 시 graceful degradation
- [ ] Node.js heap limit 도달 시 자동 재시작
- [ ] Redis 메모리 부족 시 캐시 eviction 정상 동작

### Circuit Breaker 테스트
- [ ] NCO 백엔드 1회 실패 → 재시도
- [ ] NCO 백엔드 3회 연속 실패 → Circuit Open (차단)
- [ ] 30초 후 Half-Open 상태로 전환
- [ ] Half-Open에서 성공 → Circuit Close (정상)
- [ ] Half-Open에서 실패 → Circuit Open 유지

### 동시성 부하 테스트
- [ ] 10개 동시 Composer 요청 처리
- [ ] 50개 동시 Chat 메시지 처리
- [ ] 100개 파일 동시 인덱싱 처리
- [ ] 부하 중 UI 응답성 유지 (입력 지연 < 200ms)
```

**테스트 파일:** `tests/stress/resource-governor.spec.ts`
**테스트 명령:** `npm run test:stress`

---

## 8. 테스트 결과 기록

### 결과 형식

```json
{
  "phase": 1,
  "testSuite": "layout",
  "timestamp": "2025-11-26T14:00:00Z",
  "results": {
    "total": 20,
    "passed": 19,
    "failed": 1,
    "skipped": 0
  },
  "failures": [
    {
      "test": "responsive-768px",
      "error": "Chat sidebar visible at 768px",
      "screenshot": "screenshots/layout-768-fail.png"
    }
  ],
  "duration": "45s",
  "agent": "AG-09"
}
```

### 결과 저장 위치

```
.nco-workspace/reports/tests/
├── phase-1/
│   ├── layout-2025-11-26.json
│   ├── editor-2025-11-26.json
│   └── ...
├── phase-2/
│   └── ...
└── summary/
    └── overall-2025-11-26.json
```

---

**문서 끝**

*본 문서는 NCO IDE Evolution 프로젝트의 테스트 체크리스트를 정의합니다.*
