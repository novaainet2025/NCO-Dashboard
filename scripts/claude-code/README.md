# NCO Claude Code Integration

NCO Dashboard와 Claude Code CLI 간의 부모-자식 관계 설정을 관리합니다.

## 아키텍처

```
┌─────────────────────────────────────────────────────────────────┐
│                    NCO Dashboard (PARENT)                       │
│                                                                 │
│  /mnt/d/NCO-Dashboard/                                          │
│  ├── config/                                                    │
│  │   └── nco-global.json      ← Single Source of Truth         │
│  └── scripts/claude-code/                                       │
│      ├── nco-statusline.sh    ← Master Status Line Script      │
│      ├── install.sh           ← Installer                       │
│      └── README.md                                              │
└─────────────────────────────────────────────────────────────────┘
                              │
                              │ Symlink / Inheritance
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                    Claude Code (CHILD)                          │
│                                                                 │
│  ~/.claude/                                                     │
│  ├── settings.json            ← References parent config       │
│  │   └── statusLine._parent: "/mnt/d/NCO-Dashboard/..."        │
│  └── hooks/                                                     │
│      └── nco-statusline.sh    ← Symlink to parent script       │
└─────────────────────────────────────────────────────────────────┘
```

## 파일 구조

### Parent (NCO Dashboard)

| 파일 | 설명 |
|------|------|
| `config/nco-global.json` | 전역 NCO 설정 (AI providers, 색상, URL 등) |
| `scripts/claude-code/nco-statusline.sh` | 상태 표시줄 마스터 스크립트 |
| `scripts/claude-code/install.sh` | Claude Code 설치 스크립트 |

### Child (Claude Code)

| 파일 | 설명 |
|------|------|
| `~/.claude/settings.json` | Claude Code 설정 (parent 참조 포함) |
| `~/.claude/hooks/nco-statusline.sh` | 심볼릭 링크 → NCO Dashboard |

## 설치

```bash
bash /mnt/d/NCO-Dashboard/scripts/claude-code/install.sh
```

## 상태 표시줄 형식

```
[Opus 4.5] API:✓ WS:✓ [Gem GmA Cdx Oll Cla Cop Cur Aid ] 8/8 | Ctx:17% | 📁 Project | $2.12
```

### 구성 요소

| 요소 | 설명 |
|------|------|
| `[Opus 4.5]` | 현재 모델명 |
| `API:✓` | NCO Backend 연결 상태 |
| `WS:✓` | NCO WebSocket 연결 상태 |
| `[Gem GmA ...]` | 8개 AI Provider 상태 |
| `8/8` | 온라인 Provider 수 |
| `Ctx:17%` | 컨텍스트 윈도우 사용률 |
| `📁 Project` | 현재 프로젝트명 |
| `$2.12` | 누적 비용 |

### AI Provider 약어

| 약어 | Provider |
|------|----------|
| Gem | Gemini |
| GmA | Gemini API |
| Cdx | Codex |
| Oll | Ollama |
| Cla | Claude Code |
| Cop | Copilot |
| Cur | Cursor Agent |
| Aid | Aider |

### 색상 코드

- **녹색**: 온라인/준비
- **빨간색**: 작업 중 (BullMQ active job)
- **회색**: 오프라인

## 설정 변경

모든 설정은 부모(NCO Dashboard)에서 관리됩니다:

```bash
# Provider 추가/수정
vim /mnt/d/NCO-Dashboard/config/nco-global.json
```

변경사항은 자동으로 모든 Claude Code 인스턴스에 적용됩니다.

## 상속 규칙

1. **Strict Mode**: 자식은 부모 설정을 그대로 상속
2. **Override 허용**: `statusLine.format`만 자식에서 재정의 가능
3. **Sync on Startup**: 시작 시 부모 설정과 동기화

## 트러블슈팅

### 상태 표시줄이 표시되지 않음

```bash
# 스크립트 직접 테스트
echo '{"model":{"display_name":"Test"}}' | bash ~/.claude/hooks/nco-statusline.sh
```

### NCO 오프라인 표시

```bash
# NCO 상태 확인
curl http://localhost:6200/health
```

### 심볼릭 링크 재설정

```bash
bash /mnt/d/NCO-Dashboard/scripts/claude-code/install.sh
```
