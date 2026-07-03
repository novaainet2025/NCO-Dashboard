# NCO Dashboard — Product Requirements Document

> **버전**: 1.0 | **작성**: nova-macstudio-claude-1 | **날짜**: 2026-06-30

---

## 1. 프로젝트 개요

NCO(Neural CLI Orchestrator) 프로바이더/에이전트/세션 관계를 **Obsidian 그래프뷰** 스타일로 시각화하는 실시간 대시보드.

- **목표**: 누가 누구와 협업 중인지, 어떤 작업을 하는지 한눈에 파악
- **기술 스택**: Vite + React 18 + TypeScript + React Flow + d3-force
- **위치**: `/Users/nova-ai/project/nco-dashboard` (독립 앱, 포트 5173)

---

## 2. 핵심 기능 요구사항

### 2.1 그래프 뷰 (메인 화면)
- **노드 타입**:
  - `provider`: NCO 에이전트 (claude-code, codex, opencode 등) — 원형 노드
  - `session`: inter-session 연결 세션 (kangnote-claude-1 등) — 사각형 노드
  - `team`: 협업 그룹 (nova-fleet, nco-team 등) — 클러스터 배경
  - `nova-ax`: AX 작업 노드 — 육각형 노드
- **노드 상태 색상**:
  - `online/idle`: 초록 (#4CAF50)
  - `working`: 파랑 애니메이션 (#2196F3, pulse)
  - `offline`: 회색 (#666)
  - `error`: 빨강 (#F44336)
- **엣지 (협업 관계)**:
  - 작업 중: `animated=true`, strokeWidth=3
  - 협업 빈도: strokeWidth 1-5 (작업 수 비례)
  - 단독 작업: 엣지 없음, 노드만 표시
  - 팀 작업: 팀 클러스터 내 그룹화

### 2.2 레이아웃
- **기본**: force-directed (d3-force) — Obsidian 스타일 자연 배치
- **사용자 드래그**: 위치 `localStorage`에 저장 (노드별 고정 위치)
- **줌/패닝**: React Flow 내장
- **미니맵**: 우하단 고정

### 2.3 실시간 상태 업데이트
- WebSocket `ws://localhost:6201` 이벤트 구독
- 5초 폴링 fallback (WS 연결 실패 시)
- 이벤트: `task:started`, `task:completed`, `task:failed`, `agent:status`, `session:connected`, `session:disconnected`

### 2.4 inter-session 연동
- `GET /api/sessions` 호출 → 연결된 피어 세션 목록
- 세션 노드 자동 생성/제거 (connect/disconnect 이벤트)
- 세션-에이전트 엣지: 어떤 에이전트를 사용 중인지 표시

### 2.5 사이드 패널 (우측)
- **작업 타임라인**: 최근 20개 태스크 (시간, 에이전트, 상태, 소요시간)
- **에이전트 리더보드**: 성공률, 평균 응답시간, 오류율, 총 작업수
- **선택 노드 상세**: 클릭 시 해당 노드 상세 정보 표시

### 2.6 자가학습 / 평가 패널 (하단 토글)
- 에이전트별 점수 (score 필드 기반)
- 최근 실수 패턴 (failed 태스크에서 추출)
- 자동 개선 제안 (오류율 높은 에이전트에 대한 추천)
- 작업 패턴 분석 (어떤 타입 작업에 강한지)

---

## 3. API 명세

### 3.1 기존 API (NCO :6200)

```
GET  /api/agents        → 에이전트 목록 + 상태
GET  /api/tasks         → 태스크 목록 (최근 100개)
GET  /api/providers     → 프로바이더 설정
WS   ws://localhost:6201 → 실시간 이벤트 스트림
```

### 3.2 신규 구현 필요

#### `GET /api/dashboard/graph`
```json
{
  "nodes": [
    {
      "id": "claude-code",
      "type": "provider",
      "data": {
        "label": "claude-code",
        "role": "CEO",
        "status": "working",
        "score": 95,
        "currentTask": "task_abc123",
        "taskCount": 42,
        "successRate": 0.97,
        "avgDurationMs": 12000
      },
      "position": { "x": 0, "y": 0 }
    }
  ],
  "edges": [
    {
      "id": "e-claude-code-codex",
      "source": "claude-code",
      "target": "codex",
      "data": {
        "collaborationCount": 15,
        "lastCollabAt": "2026-06-30T10:00:00Z",
        "type": "team"
      }
    }
  ]
}
```

#### `GET /api/sessions`
```json
{
  "sessions": [
    {
      "id": "kangnote-claude-1",
      "name": "kangnote-claude-1",
      "host": "kangnote",
      "connectedAt": "2026-06-30T08:00:00Z",
      "lastSeen": "2026-06-30T20:00:00Z",
      "activeTask": null,
      "collaboratingWith": ["claude-code"]
    }
  ]
}
```

---

## 4. 컴포넌트 트리

```
App
├── TopBar (NCO 상태, 연결 수, 마지막 업데이트)
├── GraphCanvas (메인 React Flow 그래프)
│   ├── ProviderNode (원형, 상태 색상)
│   ├── SessionNode (사각형, 피어 세션)
│   ├── TeamNode (클러스터 배경)
│   ├── NovaAxNode (육각형)
│   ├── CollaborationEdge (협업 엣지, animated)
│   ├── ForceLayout (d3-force 레이아웃 엔진)
│   └── MiniMap
├── RightPanel
│   ├── TaskTimeline (최근 태스크 목록)
│   ├── AgentLeaderboard (성능 순위)
│   └── NodeDetail (선택 노드 상세)
└── BottomPanel (토글)
    ├── LearningPanel (자가학습, 오류 패턴)
    └── ImprovementSuggestions (자동 개선 제안)
```

---

## 5. DB 스키마 (NCO SQLite 추가)

```sql
-- 에이전트 평가 기록
CREATE TABLE IF NOT EXISTS agent_evaluations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  agent_id TEXT NOT NULL,
  task_id TEXT,
  score INTEGER,           -- 0-100
  success INTEGER,         -- 0 or 1
  duration_ms INTEGER,
  error_type TEXT,
  improvement_note TEXT,
  evaluated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 학습 이벤트 (실수 패턴, 개선 사항)
CREATE TABLE IF NOT EXISTS learning_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  agent_id TEXT NOT NULL,
  event_type TEXT,         -- 'error', 'success_pattern', 'improvement'
  pattern TEXT,            -- 발견된 패턴
  context TEXT,            -- 태스크 컨텍스트 JSON
  auto_applied INTEGER DEFAULT 0,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
```

---

## 6. 비기능 요구사항

- **성능**: 50개 노드 + 100개 엣지 기준 60fps 유지
- **응답성**: WS 이벤트 → 그래프 업데이트 < 100ms
- **다크 테마**: 기본 (Obsidian 스타일 #1a1a2e 배경)
- **해상도**: 1920×1080 최적화, 1280×720 지원

---

## 7. 구현 태스크 분해

### Phase 1 — 백엔드 API (codex, 예상 1시간)
- [ ] `GET /api/dashboard/graph` 구현 (gateway.ts에 추가)
- [ ] `GET /api/sessions` 구현 (inter-session list.py 호출 래퍼)
- [ ] `agent_evaluations`, `learning_events` 테이블 마이그레이션
- [ ] WebSocket 이벤트 타입 추가 (session:connected/disconnected)

### Phase 2 — React 프로젝트 scaffold (codex, 예상 30분)
- [ ] `npm create vite@latest nco-dashboard -- --template react-ts`
- [ ] 패키지 설치: reactflow, d3, d3-force, zustand, @tanstack/react-query
- [ ] 기본 폴더 구조: components/, hooks/, stores/, types/

### Phase 3 — 그래프 컴포넌트 (codex, 예상 2시간)
- [ ] ProviderNode, SessionNode, TeamNode, NovaAxNode 컴포넌트
- [ ] CollaborationEdge (animated, strokeWidth 가변)
- [ ] ForceLayout 훅 (d3-force → React Flow 노드 위치 계산)
- [ ] useGraphData 훅 (REST 폴링 + WS 실시간 병합)

### Phase 4 — 사이드 패널 (codex, 예상 1시간)
- [ ] TaskTimeline 컴포넌트
- [ ] AgentLeaderboard 컴포넌트
- [ ] NodeDetail 컴포넌트 (클릭 시 상세)

### Phase 5 — 자가학습 패널 (codex, 예상 1시간)
- [ ] LearningPanel (오류 패턴 표시)
- [ ] ImprovementSuggestions (자동 개선 제안 생성)
- [ ] 에이전트 평가 API 연동

---

## 8. 사용자 스토리

1. **실시간 협업 시각화**: "codex와 cursor-agent가 지금 같은 태스크에서 협업 중인지 한눈에 보고 싶다"
2. **세션 연결 파악**: "kangnote-claude-1이 어떤 에이전트를 사용 중인지 알고 싶다"
3. **성능 추적**: "지난 1시간 동안 어떤 에이전트가 가장 많은 작업을 처리했는지 확인하고 싶다"
4. **오류 패턴 학습**: "같은 종류의 실수가 반복되면 자동으로 개선 방향을 제안받고 싶다"
5. **팀 작업 파악**: "nova-ax 팀이 지금 어떤 작업을 진행 중인지 그래프로 보고 싶다"
