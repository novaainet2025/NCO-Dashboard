---
description: NCO 글로벌 메뉴 - 워크스페이스 초기화 및 모든 NCO 명령어 통합 관리
---

# 🌐 NCO Global Menu


## 사용 예시

```bash
# 그냥 실행 - 글로벌 메뉴가 표시됩니다
/nco

# 메뉴에서 번호를 선택하여 원하는 기능을 실행합니다
```

> **옵션 없음** - 실행하면 대화형 메뉴가 표시됩니다. 메뉴 번호를 선택하여 진행합니다.

NCO를 모든 프로젝트에서 사용할 수 있도록 글로벌로 설정하고 관리합니다.

## ✨ 주요 기능

### 1. **프로젝트 초기화** - `/nco-init`
- 현재 프로젝트를 NCO와 연결
- 자동으로 워크스페이스 등록
- 로컬 설정 파일 생성

```bash
/nco-init
# 또는
npm run nco:init
# 또는
./scripts/nco-init.sh
```

**실행 결과:**
```
=== NCO Workspace 초기화 ===
현재 디렉토리: /path/to/my-project
폴더명: my-project
Workspace ID: my-project

[1/5] NCO API 연결 확인...
✓ NCO API 연결 성공

[2/5] 기존 워크스페이스 확인...
  워크스페이스가 없습니다. 새로 등록합니다...

[3/5] 워크스페이스 등록...
✓ 워크스페이스 등록 성공

[4/5] 로컬 설정 파일 생성...
✓ 설정 파일 생성 완료: /path/to/my-project/.nco/config.json

[5/5] 설정 파일 검증...
✓ 설정 파일 검증 완료

=== 초기화 완료 ===
```

### 2. **시스템 시작/중지**

```bash
/nco-start    # 전체 NCO 스택 시작 (Redis + Backend + Dashboard)
/nco-stop     # 모든 서비스 중지
/nco-status   # 시스템 상태 확인
```

### 3. **AI 상호작용** (실시간 우선)

**추천 (Real-time Streaming):**
```bash
/nco-realtime [topic]                # 즉시 실시간 토론 시작 ⭐ 가장 빠름
/nco-discussion <topic>              # AI들 간 실시간 토론 (PRIMARY MODE)
/nco-consensus <topic>               # AI들이 실시간 합의
/nco-parallel <providers>            # 여러 AI 병렬 실시간 실행
```

**기본 (Legacy):**
```bash
/nco-task <provider> <prompt>        # 특정 AI에게 태스크 제출
/nco-broadcast <prompt>              # 모든 AI에게 동시 전송
```

### 4. **시스템 관리**

```bash
/nco-providers  # 사용 가능한 AI 목록
/nco-daemons    # AI 데몬 관리 (list, start, stop, restart)
/nco-workspace  # 워크스페이스 관리 (list, add, remove)
/nco-skills     # 스킬 설치 및 관리
/nco-logs       # NCO 엔진 로그 보기
```

### 5. **도움말**

```bash
/nco-help       # 모든 NCO 명령어 참고
/nco-init help  # nco-init 상세 도움말
```

---

## 🚀 글로벌 설정 방식

### Claude Code가 `/nco` 명령어를 찾는 순서

```
1. 현재 프로젝트 .claude/commands/nco.md (이 파일)
   ↓
2. 프로젝트 루트 .claude/commands/nco.md
   ↓
3. Claude Code 글로벌 ~/.claude/commands/nco.md
   ↓
4. 기본 /nco-help 출력
```

### 각 프로젝트별 로컬 설정

```
프로젝트 폴더/
├── .nco/                 # ← 로컬 설정 디렉토리
│   └── config.json       # ← workspace 정보 저장
├── .nco-workspace/       # ← 프로젝트별 데이터
│   ├── docs/
│   ├── reports/
│   └── ...
└── .nco-rules/          # ← 프로젝트별 규칙
```

---

## 📋 사용 시나리오

### 시나리오 1: 새 프로젝트에서 NCO 시작

```bash
# 1. 프로젝트 폴더로 이동
cd /path/to/new-project

# 2. NCO 초기화
/nco-init

# 3. NCO 시스템 시작
/nco-start

# 4. AI와 상호작용
/nco-broadcast "프로젝트 분석 요청"
/nco-parallel gemini codex "코드 리뷰 해줘"
```

### 시나리오 2: 다른 프로젝트에서 /nco 사용

```bash
# 1. 프로젝트 폴더로 이동
cd /path/to/another-project

# 2. 첫 번째 초기화 (한 번만)
/nco-init

# 3. 이제 모든 /nco 명령어 사용 가능
/nco-status     # 이 프로젝트의 워크스페이스로 실행
/nco-task gemini "코드 생성"
/nco-broadcast  # 현재 프로젝트 context 사용
```

### 시나리오 3: 멀티 프로젝트 관리

```bash
# 프로젝트 A
cd /path/to/project-a
/nco-init              # project-a 워크스페이스 등록
/nco-workspace list    # project-a의 워크스페이스만

# 프로젝트 B
cd /path/to/project-b
/nco-init              # project-b 워크스페이스 등록
/nco-workspace list    # project-b와 project-a 모두 조회

# NCO-Dashboard (중앙)
cd /mnt/d/NCO-Dashboard
/nco-status            # 모든 프로젝트의 상태 확인
/nco-workspace list    # 모든 등록된 워크스페이스
```

---

## ⚙️ 설정 파일 구조

### `.nco/config.json` (프로젝트별 로컬 설정)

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
    "defaultAI": "gemini",
    "autoInit": true
  }
}
```

### 글로벌 설정

NCO 시스템은 다음 위치에서 글로벌 설정을 찾습니다:

```bash
# Claude Code 글로벌 설정
~/.claude/settings.json
~/.claude/commands/

# 프로젝트별 설정
/path/to/project/.nco/config.json
/path/to/project/.nco-workspace/
/path/to/project/.nco-rules/
```

---

## 🔗 관련 명령어

| 명령어 | 파일 | 설명 |
|--------|------|------|
| `/nco-init` | `.claude/commands/nco-init.md` | 프로젝트 초기화 |
| `/nco-start` | `.claude/commands/nco-start.md` | NCO 시작 |
| `/nco-stop` | `.claude/commands/nco-stop.md` | NCO 중지 |
| `/nco-status` | `.claude/commands/nco-status.md` | 상태 확인 |
| `/nco-realtime` | `.claude/commands/nco-realtime.md` | 즉시 실시간 토론 ⭐ |
| `/nco-discussion` | `.claude/commands/nco-discussion.md` | AI 실시간 토론 (PRIMARY) |
| `/nco-consensus` | `.claude/commands/nco-consensus.md` | AI 실시간 합의 |
| `/nco-parallel` | `.claude/commands/nco-parallel.md` | 병렬 실시간 실행 |
| `/nco-task` | `.claude/commands/nco-task.md` | 태스크 제출 (실시간) |
| `/nco-broadcast` | `.claude/commands/nco-broadcast.md` | 전체 broadcast |
| `/nco-providers` | `.claude/commands/nco-providers.md` | AI 목록 |
| `/nco-daemons` | `.claude/commands/nco-daemons.md` | 데몬 관리 |
| `/nco-workspace` | `.claude/commands/nco-workspace.md` | 워크스페이스 관리 |
| `/nco-skills` | `.claude/commands/nco-skills.md` | 스킬 관리 |
| `/nco-logs` | `.claude/commands/nco-logs.md` | 로그 보기 |
| `/nco-help` | `.claude/commands/nco-help.md` | 도움말 |

---

## 📚 추가 문서

- **자세한 설정**: [nco-init.md](./nco-init.md)
- **API 참고**: `.nco-workspace/docs/api-reference.md`
- **프로젝트 규칙**: [CLAUDE.md](../../CLAUDE.md)

---

## ⚠️ 주의사항

### 필수 조건

```bash
# 1. NCO API 실행 필요
npm run nco:start

# 2. 필수 도구 설치
curl     # HTTP 요청
jq       # JSON 처리
```

### 첫 번째 사용

```bash
# 1단계: 프로젝트 초기화
/nco-init

# 2단계: 확인
cat .nco/config.json
```

### 문제 해결

```bash
# NCO API 연결 확인
curl http://localhost:6200/health

# 워크스페이스 목록 확인
/nco-workspace list

# 자세한 로그 보기
/nco-logs tail 50
```

---

## 🎯 다음 단계

1. **현재 프로젝트 초기화**: `/nco-init`
2. **시스템 시작**: `/nco-start`
3. **상태 확인**: `/nco-status`
4. **AI와 실시간 상호작용**: `/nco-realtime`, `/nco-discussion` 사용 (권장 ⭐)
5. **다른 프로젝트에서도 반복**: 모든 프로젝트가 NCO 사용 가능

## 🌟 실시간 모드 장점

- **Live Streaming**: 토큰 단위 실시간 응답
- **Instant Intervention**: AI 대화 중 즉시 개입
- **Sentiment Analysis**: 실시간 감정 분석
- **Topic Tracking**: 주제 변화 실시간 추적
- **Lower Latency**: 폴링 대비 훨씬 빠름
- **Better UX**: 사용자가 진행 상황 즉시 확인

---

**💡 팁**: 모든 `/nco-*` 명령어는 현재 프로젝트의 `.nco/config.json`을 참고하여 자동으로 올바른 워크스페이스에 연결됩니다.

