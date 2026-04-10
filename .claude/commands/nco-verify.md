# NCO 글로벌 설정 검증


## 사용 예시

```bash
# 그냥 실행 - 글로벌 설정 검증을 수행합니다
/nco-verify
```

> **옵션 없음** - 9개 프로바이더에 대해 7개 검증 항목(설정 파일, 포트, 데몬, API 등)을 자동 검사합니다.

NCO 글로벌 설정이 모든 레이어에서 올바르게 구성되어 있는지 검증합니다.

## 검증 항목 (7개)

| 검증 | 파일 | 기대값 |
|------|------|--------|
| 1. Global Config | `config/nco-global.json` | 9 providers |
| 2. Type Definition | `src/types/ai-provider.ts` | 9 providers |
| 3. CLI Statusline | `scripts/claude-code/nco-statusline.sh` | 9 providers |
| 4. Global Hook | `~/.claude/hooks/nco-statusline.sh` | Symlink |
| 5. Global Settings | `~/.claude/settings.json` | statusLine configured |
| 6. NCO API | `http://localhost:6200/api/ai-providers` | 9 providers |
| 7. Global Commands | `~/.claude/commands/nco*.md` | All synced |

## 실행

```bash
# 스크립트 실행
/mnt/d/NCO-Dashboard/scripts/nco-verify-global.sh

# 또는 npm 사용
npm run nco:verify
```

## 9개 AI 프로바이더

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
| Opn | OpenCode | Super Provider |

## 문제 해결

검증 실패 시 `/nco-init`를 실행하여 글로벌 설정을 동기화하세요:

```bash
/nco-init
```

이 명령은 자동으로:
- Claude Code 상태바 훅 설정 (9개 프로바이더)
- 글로벌 NCO 명령어 동기화
- NCO 시스템 시작
