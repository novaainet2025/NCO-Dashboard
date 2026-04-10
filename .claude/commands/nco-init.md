# NCO 워크스페이스 초기화


## 사용 예시

```bash
# 그냥 실행 - 현재 디렉토리를 NCO 워크스페이스로 초기화합니다
/nco-init
```

> **옵션 없음** - 9단계(API 확인 → 워크스페이스 등록 → 설정 생성 → 디렉토리 구성 → 검증 → 상태바 → 명령어 동기화 → 시스템 시작 → 완료 보고)를 자동으로 수행합니다.

현재 디렉토리를 NCO workspace로 초기화합니다.

## 동작 과정 (9단계)

1. **NCO API 연결 확인**: NCO API가 실행 중인지 확인
2. **기존 워크스페이스 확인**: NCO API를 통해 이미 등록되어 있는지 확인
3. **워크스페이스 등록**: 없으면 새로 등록
4. **로컬 설정 파일 생성**: `.nco/config.json` 파일 생성/업데이트
5. **프로젝트 Workspace 디렉토리 생성**: `.nco-workspace/` 디렉토리 구조 생성
6. **설정 파일 검증**: 생성된 설정 파일의 유효성 확인
7. **Claude Code 상태바 설정 (9개 AI 프로바이더)**: 글로벌 상태바 훅 설정 ⭐
8. **글로벌 NCO 명령어 동기화**: `~/.claude/commands/` 업데이트 ⭐
9. **NCO 시스템 시작**: Redis + Backend + Dashboard 자동 시작 🚀

### AI 프로바이더 (9개)

| 약어 | 이름 | 역할 |
|------|------|------|
| Cla | Claude Code | Commander |
| Gem | Gemini | Supervisor |
| GmA | Gemini API | Supervisor |
| Cdx | Codex | Worker |
| Oll | Ollama | Worker |
| Cop | GitHub Copilot | Worker |
| Cur | Cursor Agent | Analyst |
| Aid | Aider | Worker |
| Opn | OpenCode | Super Provider (75+ LLMs) |

## 사용법

### 방법 1: npm 스크립트 사용 (권장)

```bash
# NCO Dashboard 프로젝트에서
cd /mnt/d/NCO-Dashboard
npm run nco:init

# 다른 프로젝트에서
cd /path/to/my-project
npm run nco:init
```

### 방법 2: 직접 스크립트 실행 (글로벌 지원)

```bash
# 글로벌 초기화 스크립트 (모든 프로젝트에서 사용)
/mnt/d/NCO-Dashboard/scripts/nco-global-init.sh

# 또는 환경 변수 설정 후 사용
export NCO_DASHBOARD_PATH=/mnt/d/NCO-Dashboard
$NCO_DASHBOARD_PATH/scripts/nco-global-init.sh
```

**편의를 위해 별칭(alias) 설정:**

```bash
# ~/.bashrc 또는 ~/.zshrc 에 추가
alias nco-init='/mnt/d/NCO-Dashboard/scripts/nco-global-init.sh'

# 사용
nco-init
```

### 방법 3: Claude Code Slash Command (글로벌)

```bash
# Claude Code에서 (어느 프로젝트에서든 사용 가능)
/nco-init

# 다른 프로젝트에서도 같은 명령어 사용
cd /path/to/other-project
/nco-init  # 자동으로 해당 프로젝트 초기화
```

**글로벌 /nco 메뉴**: `/nco` 명령어로 모든 NCO 기능 접근

## 실행 단계

스크립트는 다음 단계를 자동으로 수행합니다:

1. **의존성 확인**
   - `curl`, `jq` 명령어 설치 여부 확인
   - 누락된 도구가 있으면 설치 방법 안내 후 종료

2. **현재 디렉토리 확인**
   - 현재 작업 디렉토리와 폴더명 출력

3. **Workspace ID 생성**
   - 폴더명을 소문자로 변환
   - 특수문자를 하이픈으로 변환
   - 연속된 하이픈 정리

4. **NCO API 연결 확인**
   - `http://localhost:6200/health` 엔드포인트 확인
   - API 상태 정보 출력
   - 연결 실패 시 오류 메시지와 함께 종료

5. **기존 워크스페이스 확인**
   - `GET /api/workspaces/{workspace_id}` 호출
   - HTTP 상태 코드 확인 (200: 존재, 404: 없음)
   - 이미 등록되어 있으면 정보 출력

6. **워크스페이스 등록** (없는 경우)
   - `POST /api/workspaces` 호출
   - HTTP 상태 코드 확인 (200/201: 성공)
   - 등록 성공 시 정보 출력
   - 실패 시 상세한 오류 메시지 출력

7. **로컬 설정 파일 생성**
   - `.nco/config.json` 파일 생성/업데이트
   - workspace 정보와 NCO API URL 저장
   - 기존 설정이 있으면 병합 (기존 설정 보존)

8. **설정 파일 검증**
   - 생성된 설정 파일의 유효성 확인
   - JSON 형식 및 필수 필드 검증
   - 설정 파일 내용 출력

## 생성되는 설정 파일

`.nco/config.json` 파일 예시:

```json
{
  "workspace": {
    "id": "nco-dashboard",
    "name": "NCO-Dashboard",
    "path": "/mnt/d/NCO-Dashboard",
    "registeredAt": "2025-12-15T02:01:00.000Z",
    "apiRegistered": true
  },
  "nco": {
    "apiUrl": "http://localhost:6200",
    "wsUrl": "ws://localhost:6201"
  }
}
```

## 결과

- ✅ 워크스페이스가 NCO API에 등록됨
- ✅ `.nco/config.json` 파일 생성/업데이트
- ✅ `.nco-workspace/` 디렉토리 구조 생성
- ✅ 설정 파일 유효성 검증 완료
- ✅ **Claude Code 상태바 설정** (9개 AI 프로바이더 표시)
- ✅ **글로벌 NCO 명령어 동기화** (`~/.claude/commands/`)
- ✅ **NCO 시스템 자동 시작** (Redis + Backend + Dashboard)
- ✅ 대시보드 접속 가능: http://localhost:6260
- ✅ 이후 해당 디렉토리에서 실행되는 모든 NCO 태스크는 자동으로 이 workspace에 연결됨
- ✅ 로컬에서도 workspace 정보 참조 가능
- ✅ 어떤 워크스페이스에서도 동일한 9개 프로바이더 상태바 표시

## 출력 예시

```
════════════════════════════════════════════════════════════
   🌐 NCO 글로벌 Workspace 초기화
════════════════════════════════════════════════════════════

현재 디렉토리: /mnt/d/my-project
폴더명: my-project
Workspace ID: my-project

[1/9] NCO API 연결 확인...
✓ NCO API 연결 성공
   상태: healthy

[2/9] 기존 워크스페이스 확인...
  워크스페이스가 없습니다. 새로 등록합니다...

[3/9] 워크스페이스 등록...
✓ 워크스페이스 등록 성공

[4/9] 로컬 설정 파일 생성...
✓ 설정 파일 생성 완료: /mnt/d/my-project/.nco/config.json

[5/9] 프로젝트별 Workspace 디렉토리 생성...
✓ Workspace 디렉토리 생성 완료

[6/9] 설정 파일 검증...
✓ 설정 파일 검증 완료

[7/9] Claude Code 상태바 설정 (9개 AI 프로바이더)...

[Claude Code 상태바 설정]
✓ 상태바 심링크 생성: ~/.claude/hooks/nco-statusline.sh
   → /mnt/d/NCO-Dashboard/scripts/claude-code/nco-statusline.sh
✓ Claude Code 설정 업데이트 완료
   프로바이더 수: 9개 (claude-code,gemini,gemini-api,codex,ollama,copilot,cursor-agent,aider,opencode)

[8/9] 글로벌 NCO 명령어 동기화...
✓ NCO 명령어 최신 상태

[9/9] NCO 시스템 시작...
✓ NCO 시스템을 시작합니다...

═══════════════════════════════════════════════════
  NCO System Started Successfully
═══════════════════════════════════════════════════

  Services:
    • NCO API Gateway    → http://localhost:6200
    • NCO WebSocket      → ws://localhost:6201
    • Dashboard          → http://localhost:6260
    • Redis              → localhost:6379

════════════════════════════════════════════════════════════
   ✓ NCO Workspace 초기화 및 시스템 시작 완료
════════════════════════════════════════════════════════════

🤖 AI 프로바이더 (9개):
   Cla(Claude) Gem(Gemini) GmA(GeminiAPI) Cdx(Codex) Oll(Ollama)
   Cop(Copilot) Cur(Cursor) Aid(Aider) Opn(OpenCode)
   상태바에서 모든 프로바이더 상태를 확인할 수 있습니다.
```

## 주의사항

- **자동 시스템 시작**: 초기화 완료 후 `nco-init` 스크립트가 자동으로 NCO 시스템(Redis + Backend + Dashboard)을 시작합니다.
  - 시스템이 이미 실행 중이면 문제 없이 진행됩니다.
  - 시스템 시작 실패 시 경고 메시지가 표시되지만, 초기화 자체는 완료됩니다.
  - 수동으로 시작하려면: `npm run nco:start`

- **필수 도구 설치**: 스크립트 실행을 위해 `curl`과 `jq`가 설치되어 있어야 합니다.
  ```bash
  # Ubuntu/Debian
  sudo apt-get install curl jq
  
  # macOS
  brew install curl jq
  ```
  
  스크립트는 시작 시 자동으로 필수 도구를 확인하며, 누락된 도구가 있으면 설치 방법을 안내합니다.

- **기존 설정 보존**: 이미 `.nco/config.json` 파일이 있으면 기존 설정을 유지하면서 workspace 정보만 업데이트합니다. 다른 설정 항목은 그대로 보존됩니다.

- **에러 처리**: 스크립트는 각 단계에서 발생할 수 있는 오류를 명확하게 표시하며, HTTP 상태 코드를 확인하여 정확한 오류 원인을 파악할 수 있습니다.

## 환경 변수

- `NCO_API_URL`: NCO API 기본 URL (기본값: `http://localhost:6200`)

```bash
NCO_API_URL=http://localhost:6200 npm run nco:init
```
