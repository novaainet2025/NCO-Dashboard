# MANDATORY: Mesh Network & Cognitive Agent Team Rules

**Version:** 1.0.0
**Status:** ENFORCED
**Priority:** P0 - ABSOLUTE
**Last Updated:** 2026-01-30

---

## Overview

NCO Mesh Network enables multiple CLI instances to form a **cognitive agent team** with specialized roles across 4 cognitive layers. Each CLI automatically discovers peers, receives a role, and collaborates through delegation chains.

---

## 1. Cognitive Layer Architecture (4 Layers)

```
┌─────────────────────────────────────────────────────────┐
│  Layer 1: MANAGEMENT (관리 & 전략)                       │
│  ★ Commander  📐 Architect                               │
│  → 전략 수립, 아키텍처 설계, 최종 의사결정               │
├─────────────────────────────────────────────────────────┤
│  Layer 2: INFORMATION (정보 & 분석)                      │
│  🔍 Researcher  📊 Analyst                               │
│  → 정보 수집, 데이터 분석, 인사이트 도출                 │
├─────────────────────────────────────────────────────────┤
│  Layer 3: EXECUTION (실행 & 생성)                        │
│  ⚙ Engineer  🎨 Designer                                │
│  → 코드 구현, UI/UX 디자인, 산출물 생성                  │
├─────────────────────────────────────────────────────────┤
│  Layer 4: QUALITY (품질 & 검증)                          │
│  📝 Reviewer  ✅ Validator                               │
│  → 코드 리뷰, 테스트 검증, 품질 보증                    │
└─────────────────────────────────────────────────────────┘
```

---

## 2. Eight Roles (8역할)

| Role | Icon | Layer | Responsibility |
|------|------|-------|----------------|
| **commander** | ★ | management | 전체 지휘, 작업 분배, 최종 결정 |
| **architect** | 📐 | management | 아키텍처 설계, 기술 방향 결정 |
| **researcher** | 🔍 | information | 정보 수집, 문서 조사, 기술 리서치 |
| **analyst** | 📊 | information | 데이터 분석, 패턴 파악, 인사이트 도출 |
| **engineer** | ⚙ | execution | 코드 구현, 기능 개발, 테스트 작성 |
| **designer** | 🎨 | execution | UI/UX 디자인, 스타일링, 프론트엔드 |
| **reviewer** | 📝 | quality | 코드 리뷰, 버그 발견, 개선점 제안 |
| **validator** | ✅ | quality | 최종 검증, 테스트 실행, 품질 확인 |

---

## 3. Delegation Chain (위임 체계)

```
management → information, execution, quality (모든 하위 계층에 위임 가능)
information → execution (실행 계층에 위임 가능)
quality → execution (실행 계층에 위임 가능)
execution → (위임 불가 - 실행만 수행)
```

### Rules

| ✅ ALLOWED | ❌ FORBIDDEN |
|-----------|-------------|
| Commander → Engineer에 작업 위임 | Engineer → Commander에 작업 위임 |
| Analyst → Designer에 구현 위임 | Designer → Researcher에 조사 위임 |
| Reviewer → Engineer에 수정 요청 | Engineer → Reviewer에 작업 위임 |
| Commander → 모든 역할에 위임 | Worker 계층 간 상호 위임 |

---

## 4. Single Commander Constraint

```
❗ Commander는 반드시 1명만 존재해야 합니다.
→ 두 번째 commander 요청 시 자동으로 architect로 강등
→ Commander 퇴장 시 architect가 자동 승격 (vice → commander)
```

---

## 5. AI Provider Default Role Mapping

| Provider | Default Role | Rationale |
|----------|-------------|-----------|
| claude-code | commander | 최고 성능, 복잡한 판단 |
| opencode | architect | 75+ LLM 접근, 설계 관점 |
| gemini | designer | UI/UX 디자인 (Gemini 3 Pro) |
| gemini-api | analyst | 데이터 처리, 분석 |
| codex | engineer | 코드 생성 전문 |
| aider | engineer | 코드 편집 전문 |
| cursor-agent | reviewer | 코드 분석, 리뷰 |
| copilot | researcher | UI/코드 보조 |
| ollama | validator | 로컬 검증, 독립 판단 |

---

## 6. Mesh CLI Commands

### 자동 실행 (세션 시작 시)

```bash
# session-start.sh에서 자동 실행
mesh-join "${NCO_CLI_NAME:-}" "${NCO_CLI_ROLE:-}"
```

### Bash Shell Commands (mesh-client.sh)

| Command | Description | Example |
|---------|-------------|---------|
| `mesh-join [name] [role]` | 메시 네트워크 참여 | `mesh-join alpha commander` |
| `mesh-leave` | 메시 네트워크 탈퇴 | `mesh-leave` |
| `mesh-status` | 현재 노드 상태 확인 | `mesh-status` |
| `mesh-team` | 인지 계층별 팀 구성 표시 | `mesh-team` |
| `mesh-role-set <role>` | 런타임 역할 변경 | `mesh-role-set architect` |
| `mesh-task <target> "prompt"` | 특정 노드에 작업 위임 | `mesh-task bravo "코드 리뷰"` |
| `mesh-say "message"` | 전체 메시지 브로드캐스트 | `mesh-say "작업 시작"` |

---

## 7. Team Presets (팀 구성 프리셋)

```bash
bash scripts/nco-team-launch.sh [preset]
```

| Preset | Roles | Use Case |
|--------|-------|----------|
| `full` | 8역할 전체 | 대규모 프로젝트 |
| `small` | commander, researcher, engineer, reviewer | 일반 작업 |
| `code` | commander, architect, engineer×2, reviewer | 코드 개발 |
| `research` | commander, researcher×2, analyst, validator | 리서치/분석 |

### CLI Launch (각 터미널에서)

```bash
NCO_CLI_NAME=alpha   NCO_CLI_ROLE=commander  claude
NCO_CLI_NAME=bravo   NCO_CLI_ROLE=architect  claude
NCO_CLI_NAME=charlie NCO_CLI_ROLE=engineer   claude
```

---

## 8. Status Bar Display

Claude Code 상태바에 메시 노드 이름과 역할이 표시됩니다.

```
[Opus 4.5] ★alpha(cmd) | API:✓ WS:✓ [Cla Gem ...] 9/9 | Ctx:12% | 📁 NCO-Dashboard | $0.45
```

| Format | Example | Description |
|--------|---------|-------------|
| `{icon}{name}({short})` | `★alpha(cmd)` | Commander named alpha |
| `📐bravo(arc)` | Architect named bravo |
| `⚙charlie(eng)` | Engineer named charlie |

Role short names: cmd, arc, res, anl, eng, dsg, rev, val

---

## 9. API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/mesh/join` | 노드 참여 (name, requestedRole) |
| `POST` | `/api/mesh/leave` | 노드 탈퇴 |
| `GET` | `/api/mesh/topology` | 전체 토폴로지 조회 |
| `GET` | `/api/mesh/team` | 인지 계층별 팀 구성 |
| `POST` | `/api/mesh/role` | 런타임 역할 변경 |
| `POST` | `/api/mesh/task` | 작업 위임 |
| `POST` | `/api/mesh/broadcast` | 전체 메시지 |

---

## 10. Key Files

| Purpose | File |
|---------|------|
| Role definitions (shared) | `plugins/shared/mesh-roles.ts` |
| Frontend types | `src/types/mesh-roles.ts` |
| Mesh network plugin | `plugins/vite-mesh-network-plugin.ts` |
| Mesh client (bash) | `scripts/nco-mesh-client.sh` |
| Team launcher | `scripts/nco-team-launch.sh` |
| Status bar hook | `.claude/hooks/nco-statusline.sh` |
| Session start hook | `.claude/hooks/session-start.sh` |

---

## 11. Mandatory Rules

### ✅ REQUIRED

1. **Auto-Discovery**: 메시 네트워크는 세션 시작 시 자동 참여 (`session-start.sh`)
2. **Single Commander**: Commander는 항상 1명만 존재
3. **Delegation Chain**: 인지 계층 위임 규칙 준수 (상위→하위만 가능)
4. **Role Mapping**: AI Provider는 기본 역할 매핑에 따라 배정
5. **Heartbeat**: 30초 간격 하트비트로 노드 생존 확인
6. **Status Bar**: 역할 배정 시 상태바에 이름/역할 표시
7. **Runtime Change**: `mesh-role-set`으로 런타임 역할 변경 가능
8. **Legacy Compat**: 8역할은 레거시 3역할(commander/vice/worker)과 호환

### ❌ FORBIDDEN

1. 하위 계층이 상위 계층에 작업 위임
2. Commander 역할을 2명 이상에게 배정
3. 메시 네트워크 없이 CLI 간 직접 통신
4. 역할 없이 작업 위임 시도
5. 하트비트 타임아웃 노드에 작업 위임

---

## 12. Legacy Role Compatibility

| Cognitive Role | Legacy Role |
|---------------|-------------|
| commander | commander |
| architect | vice |
| researcher | vice |
| analyst | vice |
| engineer | worker |
| designer | worker |
| reviewer | worker |
| validator | worker |

`toLegacyRole()` 함수로 자동 변환됩니다.

---

**이 규칙은 메시 네트워크 및 인지 에이전트 팀 시스템의 필수 운영 규칙입니다.**
**위반 시 작업 위임 실패 및 팀 구성 오류가 발생합니다.**
