# NCO Data Centralization Master Plan

## Project Overview

**목표**: NCO 시스템의 모든 데이터를 중앙화하고, 휘발성 데이터를 영구 저장하며, 중복 저장소를 통합

**시작일**: 2025-12-11
**예상 완료**: 4 Phases
**협업 모드**: AI Parallel + Discussion + Consensus

---

## Current Problems (발견된 문제)

| # | 문제 | 심각도 | 영향 |
|---|------|--------|------|
| P1 | Redis 데이터 휘발성 | 🔴 높음 | 서버 재시작 시 Task Master 데이터 손실 |
| P2 | Issue Log 중복 저장 | 🟡 중간 | SQLite + JSON 불일치 |
| P3 | Chat 3중 저장 | 🟡 중간 | SQLite + JSON + localStorage 동기화 문제 |
| P4 | Rate Limit 3중 저장 | 🟡 중간 | 상태 불일치 가능 |
| P5 | Workspace 중복 | 🟢 낮음 | Redis + JSON 동기화 |

---

## Solution Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                    TARGET ARCHITECTURE                           │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  [SINGLE SOURCE OF TRUTH]                                       │
│  SQLite: /mnt/d/NCO-Dashboard/db/nco.db                         │
│  ├── Task (모든 태스크 히스토리)                                  │
│  ├── Issue (모든 이슈)                                           │
│  ├── ChatSession / ChatMessage (모든 채팅)                       │
│  ├── AIProvider (AI 설정)                                        │
│  ├── Workspace (워크스페이스)                                     │
│  ├── RateLimitEvent (NEW - Rate Limit 기록)                     │
│  └── SystemSetting (시스템 설정)                                  │
│                                                                  │
│  [REAL-TIME CACHE]                                               │
│  Redis: localhost:6379 (AOF 영구저장 활성화)                      │
│  ├── nco:task:* (Task Master 실시간 상태)                        │
│  ├── nco:queue:* (BullMQ 작업 큐)                                │
│  └── nco:cache:* (API 응답 캐시)                                 │
│                                                                  │
│  [CONFIG FILES] (설정 전용)                                       │
│  .nco-workspace/                                                 │
│  ├── ai-providers.json (외부 도구 호환용)                         │
│  ├── mcp-config.json (MCP 설정)                                  │
│  └── skills-stats.json (스킬 통계)                               │
│                                                                  │
│  [DEPRECATED - 제거 예정]                                         │
│  ├── .nco-workspace/issue-log.json → SQLite Issue              │
│  ├── .nco-workspace/chat/*.json → SQLite Chat                  │
│  └── .nco-workspace/rate-limits/*.json → SQLite RateLimitEvent │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

---

## Execution Phases

### Phase 1: Redis Persistence (P1 해결)
**담당**: gemini + codex (parallel)
**목표**: Redis AOF 영구저장 활성화로 재시작 시 데이터 보존

#### Tasks:
- [ ] 1.1 Redis AOF 설정 활성화
- [ ] 1.2 Redis 재시작 테스트
- [ ] 1.3 Task Master 데이터 복구 검증

#### Test Criteria:
```bash
# Test 1.1: AOF 활성화 확인
redis-cli CONFIG GET appendonly  # Expected: "yes"

# Test 1.2: 재시작 후 데이터 보존
redis-cli SET test:persistence "test-value"
# Redis 재시작
redis-cli GET test:persistence  # Expected: "test-value"

# Test 1.3: Task Master 데이터 확인
redis-cli KEYS "nco:task:*" | wc -l  # Expected: > 0 after restart
```

---

### Phase 2: Issue Log Unification (P2 해결)
**담당**: claude-code + ollama (discussion)
**목표**: issue-log.json 제거, SQLite Issue 테이블로 통합

#### Tasks:
- [ ] 2.1 기존 JSON 데이터를 SQLite로 마이그레이션
- [ ] 2.2 vite-event-monitor-plugin.ts 수정 (API 통해 SQLite 접근)
- [ ] 2.3 issue-logger.ts 수정 (Backend API 사용)
- [ ] 2.4 issue-log.json 제거

#### Test Criteria:
```bash
# Test 2.1: 마이그레이션 검증
sqlite3 /mnt/d/NCO-Dashboard/db/nco.db "SELECT COUNT(*) FROM Issue;"
# Expected: >= 기존 JSON 파일의 이슈 수

# Test 2.2: API 테스트
curl http://localhost:6260/api/issue-log | jq '.issues | length'
# Expected: SQLite 데이터와 동일

# Test 2.3: 이슈 생성 테스트
curl -X POST http://localhost:6260/api/issue-log \
  -H "Content-Type: application/json" \
  -d '{"title":"Test Issue","severity":"low"}'
# Expected: SQLite에 저장됨
```

---

### Phase 3: Chat Data Unification (P3 해결)
**담당**: copilot + cursor-agent (consensus)
**목표**: 채팅 데이터를 SQLite로 통합, JSON/localStorage는 캐시용

#### Tasks:
- [ ] 3.1 chat/history.json → SQLite ChatMessage 마이그레이션
- [ ] 3.2 chat/sessions.json → SQLite ChatSession 마이그레이션
- [ ] 3.3 vite-chat-plugin.ts 수정 (Backend API 사용)
- [ ] 3.4 chat-store.ts 수정 (localStorage는 세션 캐시만)
- [ ] 3.5 JSON 파일 제거

#### Test Criteria:
```bash
# Test 3.1-3.2: 마이그레이션 검증
sqlite3 /mnt/d/NCO-Dashboard/db/nco.db "SELECT COUNT(*) FROM ChatSession;"
sqlite3 /mnt/d/NCO-Dashboard/db/nco.db "SELECT COUNT(*) FROM ChatMessage;"

# Test 3.3: API 테스트
curl http://localhost:6260/api/chat/sessions | jq '. | length'

# Test 3.4: 새 메시지 테스트 후 SQLite 확인
# (UI에서 메시지 전송 후)
sqlite3 /mnt/d/NCO-Dashboard/db/nco.db "SELECT * FROM ChatMessage ORDER BY timestamp DESC LIMIT 1;"
```

---

### Phase 4: Rate Limit Unification (P4 해결)
**담당**: gemini + claude-code (parallel)
**목표**: Rate Limit 데이터를 SQLite로 통합

#### Tasks:
- [ ] 4.1 RateLimitEvent 테이블 생성 (Prisma 마이그레이션)
- [ ] 4.2 rate-limits/*.json 데이터 마이그레이션
- [ ] 4.3 vite-rate-limit-plugin.ts 수정
- [ ] 4.4 rate-limit-storage.ts 수정 (SQLite API 사용)
- [ ] 4.5 JSON 파일 제거

#### Test Criteria:
```bash
# Test 4.1: 테이블 존재 확인
sqlite3 /mnt/d/NCO-Dashboard/db/nco.db ".tables" | grep RateLimitEvent

# Test 4.2: 마이그레이션 검증
sqlite3 /mnt/d/NCO-Dashboard/db/nco.db "SELECT COUNT(*) FROM RateLimitEvent;"

# Test 4.3-4.4: API 테스트
curl http://localhost:6260/api/rate-limits/history | jq '. | length'
```

---

## AI Collaboration Strategy

### Parallel Mode (병렬 실행)
- Phase 1, 4: 독립적 작업이므로 gemini + codex가 동시 진행

### Discussion Mode (토론)
- Phase 2: claude-code + ollama가 최적 마이그레이션 전략 논의

### Consensus Mode (합의)
- Phase 3: 모든 AI가 채팅 데이터 통합 방안 합의
- Final Review: 전체 아키텍처 검증

---

## Success Criteria (최종 검증)

```bash
# 1. 중복 저장소 제거 확인
ls -la .nco-workspace/issue-log.json     # Should not exist
ls -la .nco-workspace/chat/              # Should not exist
ls -la .nco-workspace/rate-limits/       # Should not exist

# 2. SQLite 데이터 무결성
sqlite3 /mnt/d/NCO-Dashboard/db/nco.db "
  SELECT 'Tasks:', COUNT(*) FROM Task
  UNION ALL SELECT 'Issues:', COUNT(*) FROM Issue
  UNION ALL SELECT 'ChatSessions:', COUNT(*) FROM ChatSession
  UNION ALL SELECT 'RateLimits:', COUNT(*) FROM RateLimitEvent;
"

# 3. Redis 영구저장 확인
redis-cli CONFIG GET appendonly  # yes
redis-cli INFO persistence | grep aof_enabled  # 1

# 4. 서버 재시작 후 데이터 보존 테스트
./scripts/stop-nco.sh
./scripts/start-nco.sh
curl http://localhost:6200/api/task-master/stats  # Data preserved
```

---

## Documentation Updates Required

완료 후 업데이트할 문서:
- [ ] CLAUDE.md - 데이터 저장소 섹션 업데이트
- [ ] ~/.claude/CLAUDE.md - 글로벌 규칙 업데이트
- [ ] .nco-skills/nco-system-management/SKILL.md - 데이터 관리 섹션 추가
- [ ] .claude/commands/nco-help.md - 데이터 명령어 추가

