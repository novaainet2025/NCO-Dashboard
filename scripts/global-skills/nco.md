---
description: NCO Global Menu - Initialize workspace and manage all NCO commands globally (project)
---

# NCO 글로벌 메뉴

NCO (Neural CLI Orchestrator) 명령어 모음입니다.

## 워크스페이스 관리

| 명령어 | 설명 |
|--------|------|
| `/nco-init` | 현재 디렉토리를 NCO 워크스페이스로 초기화 |
| `/nco-status` | NCO 시스템 상태 확인 |
| `/nco-workspace` | 워크스페이스 관리 (list, add, remove) |

## AI 작업 명령

| 명령어 | 설명 |
|--------|------|
| `/nco-task <provider> <prompt>` | 특정 AI에게 작업 요청 |
| `/nco-parallel` | 여러 AI에게 동시 요청 |
| `/nco-broadcast` | 모든 AI에게 브로드캐스트 |

## AI 협업 모드

| 명령어 | 설명 |
|--------|------|
| `/nco-discussion` | AI간 토론 모드 |
| `/nco-consensus` | AI간 합의 모드 |
| `/nco-providers` | 사용 가능한 AI 제공자 목록 |

## 시스템 관리

| 명령어 | 설명 |
|--------|------|
| `/nco-start` | NCO 시스템 시작 |
| `/nco-stop` | NCO 시스템 중지 |
| `/nco-logs` | NCO 로그 확인 |
| `/nco-dashboard` | 대시보드 열기 |

## 빠른 시작

```bash
# 1. 새 프로젝트에서 NCO 초기화
cd /path/to/my-project
/nco-init

# 2. 상태 확인
/nco-status

# 3. AI에게 작업 요청
/nco-task gemini "코드 리뷰 해줘"

# 4. 여러 AI에게 동시 요청
/nco-parallel
```

## 대시보드 접속

```
http://localhost:6260
```

## 환경 변수

| 변수 | 기본값 | 설명 |
|------|--------|------|
| `NCO_DASHBOARD_PATH` | `/mnt/d/NCO-Dashboard` | NCO Dashboard 경로 |
| `NCO_API_URL` | `http://localhost:6200` | NCO API URL |
| `NCO_WS_URL` | `ws://localhost:6201` | NCO WebSocket URL |

## 도움말

각 명령어에 대한 자세한 도움말:
```
/nco-help <command>
```
