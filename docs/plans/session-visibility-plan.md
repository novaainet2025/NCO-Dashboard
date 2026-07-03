# NCO Dashboard — 세션 실시간 가시성 설계서

## 목표
**모든 연결된 세션이 무슨 작업을 하는지, 어떤 프로바이더를 사용하는지, 세션 간 통신 내용을 대시보드에서 실시간으로 볼 수 있어야 한다.**

## 현재 문제
1. 세션 노드가 점으로만 보이고, 작업 내용이 표시되지 않음
2. 세션↔프로바이더 연결 관계가 보이지 않음
3. IS 메시지(세션 간 통신)가 그래프에서 시각화되지 않음
4. idle/working/waiting 상태 구분이 어려움

## 데이터 소스
| 소스 | 엔드포인트 | 제공 데이터 |
|------|-----------|------------|
| IS 메시지 | `/api/inter-session/messages` | from, to, text, ts — 세션 간 통신+상태 브로드캐스트 |
| 세션 목록 | `/api/sessions` | name, host, cwd, connectedSince |
| 태스크 | `/api/tasks` | assigned_to, prompt, status, duration |
| 활동 | `/api/activity` | session, tool, action, file, done |
| 에이전트 | `/api/agents` | id, status, currentTask, score |

## 구현 설계

### A. IS 메시지 파싱 → 세션 상태 추출
IS `status:` 브로드캐스트에서 각 세션의 실시간 상태를 파싱:

```
패턴: "status: <session-name> <N> providers <status>"
예시: "status: subnote-claude-1 15 providers all-ok"
예시: "status: snt-claude-1 7 providers working=0 all-ok"
예시: "status: idle, no active task. cwd=/mnt/d/@@project. providers=NCO online(...)"
```

파싱 결과 → `sessionStatusMap: Map<string, { status, providers, cwd, lastTs }>`

**구현 위치:** `useNCOGraph.ts` — fetchAll에서 isMessages 파싱 후 새 state로 관리

### B. 세션 노드 렌더링 강화
세션 노드(r=10)에 표시할 정보:
- **내부:** 세션 축약명 (claude-2 등)
- **하단 1줄:** 호스트명 (kangnote, subnote 등)
- **하단 2줄:** 현재 작업 상태 (IS status 파싱 결과)
- **색상:** idle=초록, working=파랑 펄스, waiting=노랑, error=빨강

### C. 세션↔프로바이더 연결선
IS status 메시지에서 `providers=NCO online(claude-code,opencode,...)` 패턴을 파싱하여:
- 해당 세션 노드 → 각 프로바이더 노드 간 연결 엣지 생성
- working 프로바이더는 파랑 실선, idle은 회색 점선

**구현 위치:** `App.tsx` — mergedGraphData useMemo에서 IS 기반 엣지 추가

### D. IS 통신 시각화
최근 5분 내 IS 메시지의 from↔to 쌍을 그래프 엣지로 표시:
- DM (1:1): 주황 점선
- broadcast: 연한 회색 (기존)
- question/answer: 노랑↔초록

**구현 위치:** `App.tsx` — 기존 `isEdges` 로직 개선 (이미 코드 있음, 활성화 확인)

### E. 대시보드 상단 세션 현황 요약
TopBar에 연결 세션 수 + working 세션 수 + 최근 IS 통신 건수 표시

**구현 위치:** `App.tsx` — TopBar 영역 (이미 IS 카운터 있음)

## 파일 변경 계획
| 파일 | 변경 내용 | 예상 라인 |
|------|-----------|-----------|
| `useNCOGraph.ts` | IS status 파싱 → sessionStatusMap export | +30줄 |
| `App.tsx` | IS 기반 세션↔프로바이더 엣지 생성 | +40줄 |
| `PhysicsGraph.tsx` | 세션 노드에 상태 텍스트 + 프로바이더 연결 표시 | +20줄 |

## 검증 기준
- [ ] tsc --noEmit 0 에러
- [ ] 대시보드 200 OK
- [ ] IS 세션 16개 표시
- [ ] 세션 노드에 작업 상태 텍스트 표시
- [ ] 세션↔프로바이더 연결선 표시
- [ ] IS 통신 from↔to 연결선 표시
- [ ] 클릭 시 연결 노드 보라색 하이라이트
- [ ] RightPanel에서 세션 상세 정보 표시
