# 🌐 NCO 글로벌 설정 가이드

모든 프로젝트에서 `/nco-init`, `/nco`, `/nco-*` 명령어를 사용할 수 있도록 글로벌로 설정합니다.

---

## 📋 현재 상태

### NCO-Dashboard (중앙 프로젝트)
```
/mnt/d/NCO-Dashboard/
├── .claude/
│   └── commands/
│       ├── nco.md              ✅ 글로벌 메인 메뉴
│       ├── nco-init.md         ✅ 프로젝트 초기화
│       ├── nco-start.md        ✅
│       ├── nco-stop.md         ✅
│       ├── nco-status.md       ✅
│       ├── nco-task.md         ✅
│       ├── nco-broadcast.md    ✅
│       ├── nco-parallel.md     ✅
│       ├── nco-discussion.md   ✅
│       ├── nco-consensus.md    ✅
│       ├── nco-providers.md    ✅
│       ├── nco-daemons.md      ✅
│       ├── nco-workspace.md    ✅
│       ├── nco-skills.md       ✅
│       ├── nco-logs.md         ✅
│       └── nco-help.md         ✅
│
├── scripts/
│   ├── nco-init.sh             ✅ 프로젝트별 초기화
│   ├── nco-global-init.sh      ✅ 글로벌 초기화 (새로 추가)
│   ├── start-nco.sh            ✅
│   └── ...
│
└── .nco-workspace/             ✅ 글로벌 설정
```

### 다른 프로젝트 (예: my-project)
```
/path/to/my-project/
├── .claude/
│   └── commands/
│       ├── nco.md              ⬅️ 심링크 또는 복사
│       ├── nco-init.md         ⬅️ 심링크 또는 복사
│       └── ... (모든 nco-*.md)
│
├── .nco/
│   └── config.json             ← /nco-init 으로 자동 생성
│
└── .nco-workspace/             ← /nco-init 으로 자동 생성
```

---

## 🚀 글로벌 설정 방법

### 방법 1: 심링크 사용 (권장) 🌟

Claude Code는 `.claude/commands/` 에서 슬래시 명령어를 찾습니다. 새 프로젝트에서 NCO 명령어를 사용하려면:

**매번 프로젝트를 초기화할 때:**

```bash
# 1. 새 프로젝트 폴더로 이동
cd /path/to/my-project

# 2. .claude/commands 디렉토리 생성
mkdir -p .claude/commands

# 3. NCO 명령어 파일 심링크 생성
ln -s /mnt/d/NCO-Dashboard/.claude/commands/nco*.md .claude/commands/

# 4. 워크스페이스 초기화
/nco-init  # 또는 직접 스크립트 실행

# 5. 확인
ls -la .claude/commands/ | grep nco
```

**자동화 스크립트:**

```bash
#!/bin/bash
# setup-nco-symlinks.sh

PROJECT_PATH="$1"
NCO_DASHBOARD_PATH="/mnt/d/NCO-Dashboard"

if [ -z "$PROJECT_PATH" ]; then
  echo "사용법: $0 /path/to/project"
  exit 1
fi

# .claude/commands 디렉토리 생성
mkdir -p "$PROJECT_PATH/.claude/commands"

# 심링크 생성
cd "$PROJECT_PATH/.claude/commands"
ln -sf "$NCO_DASHBOARD_PATH/.claude/commands/nco"*.md .

echo "✓ NCO 명령어 심링크 설정 완료: $PROJECT_PATH"
echo "✓ 다음: /nco-init 실행"
```

### 방법 2: Claude Code 글로벌 설정

Claude Code는 프로젝트 `.claude/commands/` 다음으로 글로벌 위치를 확인합니다.

**위치:**
- Linux/Mac: `~/.claude/commands/`
- Windows: `%APPDATA%\Claude\.claude\commands\`

**설정 방법:**

```bash
# 1. 글로벌 명령어 디렉토리 생성
mkdir -p ~/.claude/commands

# 2. NCO 명령어 복사 또는 심링크
cp /mnt/d/NCO-Dashboard/.claude/commands/nco*.md ~/.claude/commands/
# 또는
ln -s /mnt/d/NCO-Dashboard/.claude/commands/nco*.md ~/.claude/commands/

# 3. 확인
ls ~/.claude/commands/ | grep nco
```

이제 모든 프로젝트에서 `/nco-init` 사용 가능!

### 방법 3: 환경 변수 + 스크립트

`.bashrc` 또는 `.zshrc` 에 추가:

```bash
# NCO 글로벌 초기화
export NCO_DASHBOARD_PATH="/mnt/d/NCO-Dashboard"
alias nco-init="$NCO_DASHBOARD_PATH/scripts/nco-global-init.sh"

# NCO 명령어 경로 추가 (선택)
export PATH="$NCO_DASHBOARD_PATH/scripts:$PATH"
```

사용:
```bash
nco-init  # 프로젝트 초기화
```

---

## 📝 각 프로젝트별 초기화 절차

### 단계 1: 새 프로젝트에 NCO 명령어 설정

```bash
cd /path/to/new-project

# 방법 A: 심링크 (권장)
mkdir -p .claude/commands
ln -s /mnt/d/NCO-Dashboard/.claude/commands/nco*.md .claude/commands/

# 또는 방법 B: 직접 복사
cp /mnt/d/NCO-Dashboard/.claude/commands/nco*.md .claude/commands/

# 또는 방법 C: 글로벌 설정 사용 (설정 후 생략 가능)
# ~/.claude/commands 에 이미 있으면 자동 발견
```

### 단계 2: 프로젝트 워크스페이스 등록

```bash
# Claude Code에서
/nco-init

# 자동으로 수행되는 작업:
# 1. NCO API 연결 확인
# 2. workspace ID 생성 (폴더명 기반)
# 3. NCO API에 workspace 등록
# 4. .nco/config.json 생성
# 5. .nco-workspace/ 디렉토리 구조 생성
```

### 단계 3: 프로젝트에서 NCO 사용

```bash
# 현재 프로젝트의 workspace로 자동 연결
/nco-status
/nco-task gemini "질문"
/nco-broadcast "모든 AI에게 요청"
```

---

## 🔍 Claude Code의 명령어 검색 순서

Claude Code가 `/nco-init` 을 실행할 때 다음 순서로 파일을 찾습니다:

```
1. 프로젝트 ./.claude/commands/nco-init.md      ⭐ 우선순위 최고
   ↓ (없으면)
2. 프로젝트 루트 <projectRoot>/.claude/commands/nco-init.md
   ↓ (없으면)
3. Claude Code 글로벌 ~/.claude/commands/nco-init.md
   ↓ (없으면)
4. 기본 /nco-init 명령어 (내장)
   ↓ (없으면)
5. 오류: 명령어를 찾을 수 없음
```

**즉, 심링크만 설정하면 글로벌 설정이 작동합니다!**

---

## ✅ 설정 확인

### 1. 명령어 파일 확인

```bash
# NCO 명령어 존재 여부 확인
ls -la .claude/commands/nco*.md

# 출력 예시:
# -rw-r--r--  1 user  staff   2.5K nco-init.md
# -rw-r--r--  1 user  staff   1.2K nco-start.md
# -rw-r--r--  1 user  staff   1.5K nco-status.md
# ... (모든 nco-*.md 파일)
```

### 2. 워크스페이스 설정 확인

```bash
# 프로젝트 설정 확인
cat .nco/config.json

# 출력 예시:
# {
#   "workspace": {
#     "id": "my-project",
#     "name": "my-project",
#     "path": "/path/to/my-project",
#     "registeredAt": "2025-12-16T10:00:00.000Z",
#     "apiRegistered": true
#   },
#   "nco": {
#     "apiUrl": "http://localhost:6200",
#     "wsUrl": "ws://localhost:6201"
#   }
# }
```

### 3. 명령어 실행 테스트

```bash
# 프로젝트 디렉토리에서
/nco-status

# 현재 프로젝트의 workspace 정보가 표시되어야 함
```

---

## 🎯 다중 프로젝트 시나리오

### 프로젝트 A에서 시작

```bash
cd /path/to/project-a
/nco-init              # project-a 초기화
/nco-status            # project-a 상태 확인
```

### 프로젝트 B로 이동

```bash
cd /path/to/project-b
/nco-init              # project-b 초기화
/nco-status            # project-b 상태 확인 (자동으로 project-b 선택)
```

### 중앙 NCO-Dashboard에서 모든 프로젝트 관리

```bash
cd /mnt/d/NCO-Dashboard
/nco-workspace list    # 모든 등록된 workspace 표시
/nco-daemons list      # 모든 AI 데몬 상태
/nco-status            # 글로벌 시스템 상태
```

---

## ⚙️ 고급 설정

### Claude Code 글로벌 설정 (`~/.claude/settings.json`)

```json
{
  "commands": {
    "nco-dashboard-path": "/mnt/d/NCO-Dashboard",
    "workspace-detection": "auto"
  },
  "defaults": {
    "ai-provider": "gemini",
    "workspace-auto-init": true
  }
}
```

### 프로젝트별 고급 설정 (`.nco/config.json`)

```json
{
  "workspace": {
    "id": "my-project",
    "name": "my-project",
    "path": "/path/to/my-project"
  },
  "nco": {
    "apiUrl": "http://localhost:6200",
    "wsUrl": "ws://localhost:6201"
  },
  "settings": {
    "defaultAI": "gemini",
    "autoInit": true,
    "logLevel": "info",
    "rateLimit": {
      "enabled": true,
      "maxRequests": 100
    }
  },
  "tools": {
    "allowed": ["execute", "read", "write"],
    "denied": []
  }
}
```

---

## 🔧 문제 해결

### 문제: `/nco-init` 명령어를 찾을 수 없음

**해결책:**

```bash
# 1. 명령어 파일 확인
ls -la .claude/commands/nco-init.md

# 2. 없으면 생성
mkdir -p .claude/commands
ln -s /mnt/d/NCO-Dashboard/.claude/commands/nco-init.md .claude/commands/

# 3. Claude Code 재시작
# (설정 재로드)
```

### 문제: `Error: workspace not found`

**해결책:**

```bash
# 1. 워크스페이스 초기화
/nco-init

# 2. 설정 파일 확인
cat .nco/config.json

# 3. NCO API 실행 확인
/nco-status
```

### 문제: 심링크가 작동하지 않음 (Windows)

**해결책:**

```bash
# Windows에서는 심링크 대신 복사 사용
cd /path/to/project/.claude/commands
copy C:\path\to\NCO-Dashboard\.claude\commands\nco*.md .

# 또는 PowerShell
Copy-Item -Path "C:\path\to\NCO-Dashboard\.claude\commands\nco*.md" -Destination "./"
```

---

## 📚 관련 문서

- [nco.md](./.claude/commands/nco.md) - 글로벌 메인 메뉴
- [nco-init.md](./.claude/commands/nco-init.md) - 프로젝트 초기화 상세 가이드
- [CLAUDE.md](./CLAUDE.md) - 프로젝트 규칙 및 설정

---

## 🎯 최종 체크리스트

- [ ] NCO-Dashboard의 `.claude/commands/` 에 모든 `nco-*.md` 파일 존재
- [ ] `/mnt/d/NCO-Dashboard/scripts/nco-global-init.sh` 스크립트 생성
- [ ] 새 프로젝트에서 `.claude/commands/` 심링크 또는 복사 완료
- [ ] `/nco-init` 실행하여 workspace 초기화
- [ ] `/nco-status` 로 정상 작동 확인
- [ ] 다른 프로젝트에서도 `/nco` 명령어 사용 가능 확인

---

**설정 완료 후 모든 프로젝트에서 `/nco` 명령어 사용 가능! 🎉**

