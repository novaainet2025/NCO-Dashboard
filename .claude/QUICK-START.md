# 🚀 NCO 글로벌 슬래시 명령어 - 빠른 시작

**모든 프로젝트에서 `/nco` 명령어를 사용할 수 있습니다!**

---

## ⚡ 5분 안에 시작하기

### 1단계: 현재 프로젝트 초기화 (한 번만)

```bash
# 현재 프로젝트 폴더로 이동
cd /path/to/my-project

# Claude Code에서
/nco-init

# 또는 직접 스크립트
/mnt/d/NCO-Dashboard/scripts/nco-global-init.sh
```

**자동으로 수행되는 작업:**
- ✅ `.nco/config.json` 생성 (workspace 설정)
- ✅ `.nco-workspace/` 디렉토리 생성
- ✅ NCO API에 workspace 등록
- ✅ 모든 `/nco-*` 명령어 사용 가능

### 2단계: 모든 NCO 명령어 접근

```bash
# 메인 메뉴
/nco

# 또는 구체적 명령어
/nco-status                    # 상태 확인
/nco-task gemini "안녕"        # AI에게 질문
/nco-broadcast "모두에게"      # 모든 AI에게
```

### 3단계: 다른 프로젝트에서도 반복

```bash
cd /path/to/other-project
/nco-init              # 한 번만 실행
/nco-status            # 같은 명령어 사용
```

---

## 📋 명령어 한눈에 보기

```bash
# 🔧 시스템 관리
/nco                   # 모든 명령어 메인 메뉴
/nco-init              # 프로젝트 초기화
/nco-start             # NCO 시스템 시작
/nco-stop              # NCO 시스템 중지
/nco-status            # 상태 확인

# 🤖 AI 상호작용
/nco-task <ai> <prompt>        # 특정 AI에게 질문
/nco-broadcast <prompt>        # 모든 AI에게 동시
/nco-parallel ai1 ai2 <prompt> # 여러 AI 병렬
/nco-discussion <topic>        # AI들 간 토론
/nco-consensus <topic>         # AI들이 합의

# 📊 정보 조회
/nco-providers         # AI 목록
/nco-daemons           # AI 데몬 상태
/nco-workspace list    # 등록된 워크스페이스
/nco-logs              # NCO 로그
/nco-help              # 도움말
```

---

## 🌍 다중 프로젝트 관리

```bash
# 프로젝트 A
cd /path/to/project-a
/nco-init           # 등록
/nco-status         # project-a의 상태

# 프로젝트 B로 이동
cd /path/to/project-b
/nco-init           # 등록
/nco-status         # project-b의 상태 (자동 전환)

# 중앙 대시보드에서 모두 관리
cd /mnt/d/NCO-Dashboard
/nco-workspace list # 모든 등록된 프로젝트
/nco-daemons list   # 모든 AI 상태
```

---

## 📁 프로젝트 구조

초기화 후 자동으로 생성되는 구조:

```
/path/to/my-project/
├── .nco/                          ← 로컬 설정
│   └── config.json                ← workspace ID, API URL
│
├── .nco-workspace/                ← 프로젝트별 데이터
│   ├── docs/                       ← 문서
│   ├── reports/                    ← 보고서
│   ├── tasks/                      ← 태스크 히스토리
│   └── README.md
│
├── .claude/
│   └── commands/                   ← NCO 슬래시 명령어
│       ├── nco.md
│       ├── nco-init.md
│       ├── nco-start.md
│       ├── nco-stop.md
│       ├── nco-status.md
│       ├── nco-task.md
│       ├── nco-broadcast.md
│       ├── nco-parallel.md
│       ├── nco-discussion.md
│       ├── nco-consensus.md
│       ├── nco-providers.md
│       ├── nco-daemons.md
│       ├── nco-workspace.md
│       ├── nco-skills.md
│       ├── nco-logs.md
│       └── nco-help.md
│
└── 프로젝트 파일들...
```

---

## ⚙️ 설정 파일 예시

### `.nco/config.json` (자동 생성)

```json
{
  "workspace": {
    "id": "my-project",
    "name": "my-project",
    "path": "/path/to/my-project",
    "registeredAt": "2025-12-16T10:00:00.000Z",
    "apiRegistered": true
  },
  "nco": {
    "apiUrl": "http://localhost:6200",
    "wsUrl": "ws://localhost:6201"
  },
  "settings": {
    "autoInit": true
  }
}
```

---

## 🔍 자주 묻는 질문

### Q: `/nco-init` 명령어를 찾을 수 없어요
**A:** `.claude/commands/` 디렉토리가 없으면 생성하고 심링크를 설정하세요:

```bash
mkdir -p .claude/commands
ln -s /mnt/d/NCO-Dashboard/.claude/commands/nco*.md .claude/commands/
```

### Q: 다른 프로젝트로 이동하면 어떻게 되나요?
**A:** `/nco-*` 명령어는 현재 프로젝트의 `.nco/config.json`을 자동으로 읽습니다.
- 프로젝트 A에서: 프로젝트 A의 workspace 사용
- 프로젝트 B로 이동: 프로젝트 B의 workspace 자동 전환

### Q: NCO API가 실행되지 않으면?
**A:** `/nco-init` 실행 전에 NCO 시스템을 시작하세요:

```bash
npm run nco:start
# 또는
./scripts/start-nco.sh
```

### Q: 여러 프로젝트의 workspace를 동시에 관리할 수 있나요?
**A:** 네! 중앙 NCO-Dashboard에서 모든 프로젝트를 조회할 수 있습니다:

```bash
cd /mnt/d/NCO-Dashboard
/nco-workspace list   # 모든 등록된 프로젝트
/nco-daemons list     # 모든 AI 상태
```

---

## 🔧 글로벌 설정 옵션

### 옵션 1: 심링크 (기본, 권장)

프로젝트 초기화 시 자동으로 심링크 생성:

```bash
/nco-init  # 또는
npm run nco:global-init
```

### 옵션 2: 자동 설정 스크립트

```bash
/mnt/d/NCO-Dashboard/scripts/setup-project-nco.sh /path/to/project
# 또는
npm run nco:setup -- /path/to/project
```

### 옵션 3: Claude Code 글로벌 설정

홈 디렉토리의 `.claude/commands/` 에 파일을 복사하면, 모든 프로젝트에서 자동으로 발견됩니다:

```bash
mkdir -p ~/.claude/commands
cp /mnt/d/NCO-Dashboard/.claude/commands/nco*.md ~/.claude/commands/
```

---

## 📚 상세 가이드

- **글로벌 설정**: [GLOBAL-SETUP.md](./GLOBAL-SETUP.md)
- **상세 문서**: [nco.md](./commands/nco.md)
- **초기화 가이드**: [nco-init.md](./commands/nco-init.md)
- **프로젝트 규칙**: [CLAUDE.md](../CLAUDE.md)

---

## 🚀 다음 단계

1. **현재 프로젝트 초기화**
   ```bash
   /nco-init
   ```

2. **상태 확인**
   ```bash
   /nco-status
   ```

3. **AI와 상호작용**
   ```bash
   /nco-task gemini "Hello, world!"
   /nco-broadcast "코드 리뷰 해줘"
   ```

4. **다른 프로젝트에서도 반복**
   ```bash
   cd /path/to/other-project
   /nco-init
   /nco-status
   ```

---

**💡 이제 모든 프로젝트에서 NCO의 강력한 기능을 사용할 수 있습니다! 🎉**

